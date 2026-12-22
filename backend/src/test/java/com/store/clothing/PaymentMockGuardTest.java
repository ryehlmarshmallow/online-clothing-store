package com.store.clothing;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.PaymentTransaction;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.PaymentTxnStatus;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.dto.request.CheckoutItemRequest;
import com.store.clothing.dto.request.CheckoutRequest;
import com.store.clothing.dto.request.MockPaymentRequest;
import com.store.clothing.dto.response.CheckoutResponse;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.PaymentTransactionRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.service.OrderService;
import com.store.clothing.service.PaymentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PaymentMockGuardTest extends AbstractIntegrationTest {

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private OrderService orderService;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private PaymentTransactionRepository paymentTransactionRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Test
    void mockCallbackRejectsVnPayTransaction() {
        ProductVariant variant = createVariant(3);
        CheckoutResponse checkout = orderService.checkout(new CheckoutRequest(
                List.of(new CheckoutItemRequest(variant.getId(), 1)),
                "Mock Guard Buyer",
                "0905550011",
                "1 Guard Street, District 1, HCMC",
                PaymentMethod.VNPAY,
                null,
                "test",
                "mock-guard"
        ), null);

        String idempotencyKey = checkout.payment().idempotencyKey();
        PaymentTransaction transaction = paymentTransactionRepository
                .findByIdempotencyKey(idempotencyKey).orElseThrow();
        transaction.setProvider("vnpay");
        paymentTransactionRepository.saveAndFlush(transaction);

        assertThatThrownBy(() -> paymentService.handleMockCallback(
                new MockPaymentRequest(idempotencyKey, true, null, "bypass attempt")))
                .isInstanceOf(BadRequestException.class)
                .hasFieldOrPropertyWithValue("code", "MOCK_PAYMENT_DISABLED");

        Order order = orderRepository.findById(checkout.order().id()).orElseThrow();
        assertThat(order.getPaymentStatus()).isEqualTo(PaymentStatus.PENDING);
        PaymentTransaction unchanged = paymentTransactionRepository
                .findByIdempotencyKey(idempotencyKey).orElseThrow();
        assertThat(unchanged.getStatus()).isEqualTo(PaymentTxnStatus.INITIATED);
    }

    private ProductVariant createVariant(int stock) {
        Product product = new Product();
        product.setSlug("payment-guard-" + UUID.randomUUID());
        product.setName("Payment Guard Test Piece");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setBasePriceVnd(150_000);
        product.setStatus(ProductStatus.ACTIVE);
        product = productRepository.saveAndFlush(product);

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("GUARD-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize("M");
        variant.setColor("Navy");
        variant.setColorHex("#1F2A44");
        variant.setStockQty(stock);
        variant.setReservedQty(0);
        variant.setActive(true);
        return variantRepository.saveAndFlush(variant);
    }
}
