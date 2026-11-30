package com.store.clothing.service;

import com.store.clothing.domain.enums.TryOnStatus;
import com.store.clothing.dto.response.ReportSummaryResponse;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.PaymentTransactionRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.TryOnSessionRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ReportService {

    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final double AI_COST_THRESHOLD = 40.0;

    private final OrderRepository orderRepository;
    private final TryOnSessionRepository tryOnRepository;
    private final ProductVariantRepository variantRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;

    @Transactional(readOnly = true)
    public ReportSummaryResponse summary(int days) {
        int window = Math.clamp(days, 1, 365);
        LocalDate startDate = LocalDate.now(VIETNAM).minusDays(window - 1L);
        LocalDate endDate = LocalDate.now(VIETNAM);
        Instant from = startDate.atStartOfDay(VIETNAM).toInstant();
        Instant toExclusive = endDate.plusDays(1).atStartOfDay(VIETNAM).toInstant();
        // Close the half-open query window for display so the UI shows the selected end date.
        Instant to = toExclusive.minusNanos(1);

        long revenue = orderRepository.sumPaidRevenue(from, toExclusive);
        long creditRevenue = paymentTransactionRepository.sumCreditRevenue(from, toExclusive);
        long paidOrders = orderRepository.countPaidOrders(from, toExclusive);
        long unitsSold = orderRepository.sumUnitsSold(from, toExclusive);
        long stock = variantRepository.sumStockQty();
        // Four decimals keep low-volume demo windows meaningful (4 units / 954 in stock = 0.0042).
        double turnover = stock == 0 ? 0 : Math.round((unitsSold * 10000.0) / stock) / 10000.0;
        long aiCost = tryOnRepository.sumEstimatedCost(from, toExclusive);
        long tryOnCount = tryOnRepository.countByCreatedAtBetween(from, toExclusive);
        long tryOnSuccess = tryOnRepository.countByStatusAndCreatedAtBetween(TryOnStatus.SUCCEEDED, from, toExclusive);
        double successRate = tryOnCount == 0 ? 0 : Math.round(tryOnSuccess * 10000.0 / tryOnCount) / 100.0;
        // NFR-06 guardrail: AI spend must stay below 40% of effective credit revenue, not clothing revenue.
        double ratio = creditRevenue == 0 ? (aiCost > 0 ? 100.0 : 0.0)
                : Math.round(aiCost * 10000.0 / creditRevenue) / 100.0;
        boolean alert = creditRevenue == 0 ? aiCost > 0
                : aiCost > creditRevenue * (AI_COST_THRESHOLD / 100.0);

        Map<LocalDate, long[]> daily = new LinkedHashMap<>();
        for (int i = 0; i < window; i++) {
            daily.put(startDate.plusDays(i), new long[]{0, 0});
        }
        for (Object[] row : orderRepository.dailyRevenue(from, toExclusive)) {
            LocalDate date = toLocalDate(row[0]);
            if (date != null && daily.containsKey(date)) {
                daily.get(date)[0] = ((Number) row[1]).longValue();
                daily.get(date)[1] = ((Number) row[2]).longValue();
            }
        }
        List<ReportSummaryResponse.DailyRevenue> dailyRevenue = new ArrayList<>();
        daily.forEach((date, values) -> dailyRevenue.add(
                new ReportSummaryResponse.DailyRevenue(date, values[0], values[1])));

        List<ReportSummaryResponse.TopProduct> topProducts = new ArrayList<>();
        for (Object[] row : orderRepository.topProducts(from, toExclusive)) {
            topProducts.add(new ReportSummaryResponse.TopProduct(
                    String.valueOf(row[0]),
                    ((Number) row[1]).longValue(),
                    ((Number) row[2]).longValue()));
        }

        return new ReportSummaryResponse(from, to, revenue, creditRevenue, paidOrders, unitsSold, turnover, stock,
                aiCost, ratio, AI_COST_THRESHOLD, alert, tryOnCount, successRate,
                orderRepository.countCancelled(from, toExclusive), dailyRevenue, topProducts);
    }

    @Transactional(readOnly = true)
    public String exportCsv(int days) {
        ReportSummaryResponse summary = summary(days);
        DateTimeFormatter formatter = DateTimeFormatter.ISO_LOCAL_DATE;
        StringBuilder csv = new StringBuilder();
        csv.append("section,date,revenue_vnd,paid_orders,units_sold,ai_cost_vnd,ai_cost_ratio_percent,tryon_sessions,credit_revenue_vnd\n");
        csv.append("summary,").append(formatter.format(summary.from().atZone(VIETNAM).toLocalDate()))
                .append(" to ").append(formatter.format(summary.to().atZone(VIETNAM).toLocalDate()))
                .append(',').append(summary.revenueVnd())
                .append(',').append(summary.paidOrders())
                .append(',').append(summary.unitsSold())
                .append(',').append(summary.aiCostVnd())
                .append(',').append(summary.aiCostRatioPercent())
                .append(',').append(summary.tryOnSessions())
                .append(',').append(summary.creditRevenueVnd())
                .append('\n');
        for (ReportSummaryResponse.DailyRevenue point : summary.dailyRevenue()) {
            // Daily rows carry only revenue metrics; window totals (AI cost, ratio, sessions, credit revenue) live on the summary row.
            csv.append("daily,").append(formatter.format(point.date()))
                    .append(',').append(point.revenueVnd())
                    .append(',').append(point.orders())
                    .append(",,,,,")
                    .append('\n');
        }
        return csv.toString();
    }

    private LocalDate toLocalDate(Object value) {
        if (value instanceof java.sql.Date date) {
            return date.toLocalDate();
        }
        if (value instanceof LocalDate date) {
            return date;
        }
        if (value instanceof java.util.Date date) {
            return date.toInstant().atZone(VIETNAM).toLocalDate();
        }
        return null;
    }
}
