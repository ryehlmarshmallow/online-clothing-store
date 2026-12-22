package com.store.clothing;

import com.store.clothing.domain.entity.CreditLedgerEntry;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.LedgerEntryType;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.PaymentTargetType;
import com.store.clothing.domain.enums.PaymentTxnStatus;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.dto.request.CheckoutItemRequest;
import com.store.clothing.dto.request.CheckoutRequest;
import com.store.clothing.dto.request.CreditPurchaseRequest;
import com.store.clothing.dto.request.MockPaymentRequest;
import com.store.clothing.dto.response.CheckoutResponse;
import com.store.clothing.dto.response.CreditPurchaseResponse;
import com.store.clothing.dto.response.MockPaymentResultResponse;
import com.store.clothing.repository.CreditLedgerRepository;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.PaymentTransactionRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.service.CreditService;
import com.store.clothing.service.OrderService;
import com.store.clothing.service.PaymentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class PaymentIdempotencyTest extends AbstractIntegrationTest {

    private static final int CONCURRENT_CALLBACKS = 6;

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private OrderService orderService;

    @Autowired
    private CreditService creditService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private CreditLedgerRepository ledgerRepository;

    @Autowired
    private PaymentTransactionRepository paymentTransactionRepository;

    @Test
    void duplicateOrderCallbacksConfirmExactlyOnce() throws Exception {
        ProductVariant variant = createVariant(5);
        CheckoutResponse checkout = orderService.checkout(new CheckoutRequest(
                List.of(new CheckoutItemRequest(variant.getId(), 1)),
                "Payment Buyer",
                "0905550001",
                "12 Payment Street, District 1, HCMC",
                PaymentMethod.VNPAY,
                null,
                "test",
                "idempotency"
        ), null);

        String key = checkout.payment().idempotencyKey();
        List<MockPaymentResultResponse> results = fireCallbacks(key);

        assertThat(results.stream().filter(result -> !result.duplicate()).count()).isEqualTo(1);
        assertThat(results.stream().filter(MockPaymentResultResponse::duplicate).count())
                .isEqualTo(CONCURRENT_CALLBACKS - 1);

        Order order = orderRepository.findById(checkout.order().id()).orElseThrow();
        assertThat(order.getPaymentStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(order.getStatus()).isEqualTo(com.store.clothing.domain.enums.OrderStatus.CONFIRMED);

        var transaction = paymentTransactionRepository.findByIdempotencyKey(key).orElseThrow();
        assertThat(transaction.getStatus()).isEqualTo(PaymentTxnStatus.SUCCESS);
        assertThat(transaction.getTargetType()).isEqualTo(PaymentTargetType.ORDER);
    }

    @Test
    void duplicateCreditCallbacksGrantCreditsExactlyOnce() throws Exception {
        User user = new User();
        user.setEmail("idempotency-" + UUID.randomUUID() + "@store.local");
        user.setPhone("090" + String.format("%07d", Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 10_000_000));
        user.setFullName("Idempotent Buyer");
        user.setPasswordHash("not-used-in-test");
        user.setRole(Role.CUSTOMER);
        user.setVipTier(VipTier.STANDARD);
        user.setPhoneVerified(true);
        user.setActive(true);
        user = userRepository.saveAndFlush(user);

        CreditPurchaseResponse purchase = paymentService.purchaseCredits(
                user.getId(), new CreditPurchaseRequest("PACK_20", PaymentMethod.VNPAY));
        String key = purchase.payment().idempotencyKey();
        int before = creditService.balance(user.getId());

        List<MockPaymentResultResponse> results = fireCallbacks(key);

        assertThat(results.stream().filter(result -> !result.duplicate()).count()).isEqualTo(1);
        assertThat(creditService.balance(user.getId())).isEqualTo(before + 20);
        List<CreditLedgerEntry> purchases = ledgerRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .filter(entry -> entry.getEntryType() == LedgerEntryType.PURCHASE_PACK)
                .toList();
        assertThat(purchases).hasSize(1);
        assertThat(purchases.getFirst().getCreditsDelta()).isEqualTo(20);
    }

    private List<MockPaymentResultResponse> fireCallbacks(String idempotencyKey) throws Exception {
        CountDownLatch ready = new CountDownLatch(CONCURRENT_CALLBACKS);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(CONCURRENT_CALLBACKS);
        List<MockPaymentResultResponse> results = Collections.synchronizedList(new ArrayList<>());
        List<Throwable> failures = Collections.synchronizedList(new ArrayList<>());
        AtomicInteger completed = new AtomicInteger();
        ExecutorService executor = Executors.newFixedThreadPool(CONCURRENT_CALLBACKS);
        for (int i = 0; i < CONCURRENT_CALLBACKS; i++) {
            executor.submit(() -> {
                ready.countDown();
                try {
                    start.await(10, TimeUnit.SECONDS);
                    results.add(paymentService.handleMockCallback(
                            new MockPaymentRequest(idempotencyKey, true, null, "duplicate test callback")));
                    completed.incrementAndGet();
                } catch (Throwable ex) {
                    failures.add(ex);
                } finally {
                    done.countDown();
                }
            });
        }
        assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        assertThat(done.await(60, TimeUnit.SECONDS)).isTrue();
        executor.shutdownNow();
        assertThat(failures).isEmpty();
        assertThat(completed.get()).isEqualTo(CONCURRENT_CALLBACKS);
        return results;
    }

    private ProductVariant createVariant(int stock) {
        Product product = new Product();
        product.setSlug("payment-" + UUID.randomUUID());
        product.setName("Payment Test Piece");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setBasePriceVnd(150_000);
        product.setStatus(ProductStatus.ACTIVE);
        product = productRepository.saveAndFlush(product);

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("PAY-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize("M");
        variant.setColor("Navy");
        variant.setColorHex("#1F2A44");
        variant.setStockQty(stock);
        variant.setReservedQty(0);
        variant.setActive(true);
        return variantRepository.saveAndFlush(variant);
    }
}
