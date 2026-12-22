package com.store.clothing;

import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.OrderItem;
import com.store.clothing.domain.entity.PaymentTransaction;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.TryOnSession;
import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.PaymentTargetType;
import com.store.clothing.domain.enums.PaymentTxnStatus;
import com.store.clothing.dto.response.ReportSummaryResponse;
import com.store.clothing.repository.OrderItemRepository;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.PaymentTransactionRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.TryOnSessionRepository;
import com.store.clothing.service.ReportService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class ReportMetricsTest extends AbstractIntegrationTest {

    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int CSV_COLUMNS = 9;

    @Autowired
    private ReportService reportService;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private PaymentTransactionRepository paymentTransactionRepository;

    @Autowired
    private TryOnSessionRepository tryOnSessionRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private OrderItemRepository orderItemRepository;

    @Test
    void cancelledPaidOrdersAreExcludedAndDailyCsvRowsOmitWindowTotals() {
        ReportSummaryResponse before = reportService.summary(1);

        createPaidOrder(OrderStatus.COMPLETED, 500_000L);
        createPaidOrder(OrderStatus.CANCELLED, 700_000L);

        ReportSummaryResponse after = reportService.summary(1);
        assertThat(after.revenueVnd() - before.revenueVnd()).isEqualTo(500_000L);
        assertThat(after.paidOrders() - before.paidOrders()).isEqualTo(1L);

        LocalDate today = LocalDate.now(VIETNAM);
        assertThat(after.to().atZone(VIETNAM).toLocalDate()).isEqualTo(today);
        assertThat(after.to().plusNanos(1).atZone(VIETNAM).toLocalDate()).isEqualTo(today.plusDays(1));
        assertThat(after.from().atZone(VIETNAM).toLocalDate()).isEqualTo(today);

        String csv = reportService.exportCsv(1);
        List<String> lines = csv.lines().toList();
        assertThat(lines.getFirst().split(",", -1)).hasSize(CSV_COLUMNS);
        assertThat(lines.getFirst()).startsWith("section,date,");
        assertThat(lines.getFirst()).endsWith(",credit_revenue_vnd");

        String[] summaryFields = lines.get(1).split(",", -1);
        assertThat(summaryFields).hasSize(CSV_COLUMNS);
        assertThat(summaryFields[0]).isEqualTo("summary");
        assertThat(summaryFields[1]).endsWith("to " + today);
        assertThat(summaryFields[5]).isEqualTo(String.valueOf(after.aiCostVnd()));
        assertThat(summaryFields[6]).isEqualTo(String.valueOf(after.aiCostRatioPercent()));
        assertThat(summaryFields[7]).isEqualTo(String.valueOf(after.tryOnSessions()));
        assertThat(summaryFields[8]).isEqualTo(String.valueOf(after.creditRevenueVnd()));

        List<String> dailyLines = lines.stream().filter(line -> line.startsWith("daily,")).toList();
        assertThat(dailyLines).hasSize(1);
        for (String dailyLine : dailyLines) {
            String[] dailyFields = dailyLine.split(",", -1);
            assertThat(dailyFields).hasSize(CSV_COLUMNS);
            assertThat(dailyFields[5]).isEmpty();
            assertThat(dailyFields[6]).isEmpty();
            assertThat(dailyFields[7]).isEmpty();
            assertThat(dailyFields[8]).isEmpty();
        }
    }

    @Test
    void inventoryTurnoverKeepsFourDecimalPrecisionForLowVolumeWindows() {
        ProductVariant variant = variantRepository.findAll().stream()
                .filter(item -> item.getStockQty() > 0)
                .findFirst()
                .orElseThrow();
        Order order = createPaidOrder(OrderStatus.COMPLETED, 400_000L);
        OrderItem item = OrderItem.builder()
                .order(order)
                .variant(variant)
                .productNameSnapshot("Report Test Piece")
                .skuSnapshot(variant.getSku())
                .sizeSnapshot(variant.getSize())
                .colorSnapshot(variant.getColor())
                .unitPriceVnd(100_000L)
                .quantity(4)
                .build();
        orderItemRepository.saveAndFlush(item);

        ReportSummaryResponse summary = reportService.summary(1);
        assertThat(summary.stockOnHand()).isPositive();
        assertThat(summary.unitsSold()).isPositive();
        double expected = Math.round(summary.unitsSold() * 10000.0 / summary.stockOnHand()) / 10000.0;
        assertThat(summary.inventoryTurnover()).isEqualTo(expected);
        assertThat(summary.inventoryTurnover()).isGreaterThan(0.0);
        // 4 units over ~950 on hand is 0.0042, which two-decimal rounding would erase to zero.
        assertThat(BigDecimal.valueOf(summary.inventoryTurnover()).stripTrailingZeros().scale())
                .isLessThanOrEqualTo(4);
    }

    @Test
    void creditRevenueIsReportedSeparatelyAndDrivesTheFortyPercentGuardrail() {
        ReportSummaryResponse before = reportService.summary(1);

        saveCreditPurchase();
        ReportSummaryResponse after = reportService.summary(1);

        assertThat(after.creditRevenueVnd() - before.creditRevenueVnd()).isEqualTo(200_000L);
        // A successful CREDIT_OFFER payment must not leak into paid clothing-order revenue.
        assertThat(after.revenueVnd()).isEqualTo(before.revenueVnd());

        double expectedRatio = after.creditRevenueVnd() == 0
                ? (after.aiCostVnd() > 0 ? 100.0 : 0.0)
                : Math.round(after.aiCostVnd() * 10000.0 / after.creditRevenueVnd()) / 100.0;
        assertThat(after.aiCostRatioPercent()).isEqualTo(expectedRatio);
        assertThat(after.aiCostAlert()).isEqualTo(after.aiCostVnd() > after.creditRevenueVnd() * 0.4);
    }

    @Test
    void zeroCreditRevenueMakesAnyAiSpendAFullAlert() {
        // Every test class shares the one Testcontainers PostgreSQL instance, so clear the fixtures
        // that earlier tests may have committed into today's report window.
        clearTodaysCreditRevenueAndTryOnSessions();

        ReportSummaryResponse idle = reportService.summary(1);
        assertThat(idle.creditRevenueVnd()).isZero();
        assertThat(idle.aiCostVnd()).isZero();
        assertThat(idle.aiCostRatioPercent()).isZero();
        assertThat(idle.aiCostAlert()).isFalse();

        saveTryOnCost();
        ReportSummaryResponse spending = reportService.summary(1);
        assertThat(spending.creditRevenueVnd()).isZero();
        assertThat(spending.aiCostVnd()).isEqualTo(25_000L);
        assertThat(spending.aiCostRatioPercent()).isEqualTo(100.0);
        assertThat(spending.aiCostAlert()).isTrue();
    }

    private void clearTodaysCreditRevenueAndTryOnSessions() {
        Instant windowStart = LocalDate.now(VIETNAM).atStartOfDay(VIETNAM).toInstant();
        List<PaymentTransaction> creditRevenue = paymentTransactionRepository.findAll().stream()
                .filter(txn -> txn.getTargetType() == PaymentTargetType.CREDIT_OFFER
                        && txn.getStatus() == PaymentTxnStatus.SUCCESS
                        && !txn.getCreatedAt().isBefore(windowStart))
                .toList();
        paymentTransactionRepository.deleteAll(creditRevenue);
        List<TryOnSession> sessions = tryOnSessionRepository.findAll().stream()
                .filter(session -> !session.getCreatedAt().isBefore(windowStart))
                .toList();
        tryOnSessionRepository.deleteAll(sessions);
    }

    private void saveCreditPurchase() {
        PaymentTransaction transaction = new PaymentTransaction();
        transaction.setIdempotencyKey("REPORT-CREDIT-" + UUID.randomUUID());
        transaction.setTargetType(PaymentTargetType.CREDIT_OFFER);
        transaction.setTargetId(UUID.randomUUID());
        transaction.setProvider("mock");
        transaction.setAmountVnd(200_000L);
        transaction.setStatus(PaymentTxnStatus.SUCCESS);
        paymentTransactionRepository.saveAndFlush(transaction);
    }

    private void saveTryOnCost() {
        TryOnSession session = new TryOnSession();
        session.setUserId(UUID.randomUUID());
        session.setConsentId(UUID.randomUUID());
        session.setEstimatedCostVnd(25_000);
        tryOnSessionRepository.saveAndFlush(session);
    }

    private Order createPaidOrder(OrderStatus status, long totalVnd) {
        Order order = new Order();
        order.setOrderCode("RPT-" + UUID.randomUUID().toString().replace("-", "").substring(0, 20));
        order.setRecipientName("Report Test");
        order.setRecipientPhone("0900000000");
        order.setShippingAddress("1 Report Street, District 1, HCMC");
        order.setPaymentMethod(PaymentMethod.COD);
        order.setPaymentStatus(PaymentStatus.PAID);
        order.setStatus(status);
        order.setSubtotalVnd(totalVnd);
        order.setDiscountVnd(0);
        order.setTotalVnd(totalVnd);
        return orderRepository.saveAndFlush(order);
    }
}
