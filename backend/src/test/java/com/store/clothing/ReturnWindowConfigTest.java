package com.store.clothing;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.OrderItem;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.SystemConfig;
import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.ReturnCaseStatus;
import com.store.clothing.domain.enums.ReturnCaseType;
import com.store.clothing.dto.request.ReturnCreateRequest;
import com.store.clothing.dto.response.ReturnResponse;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.SystemConfigRepository;
import com.store.clothing.service.OrderService;
import com.store.clothing.service.ReturnService;
import com.store.clothing.service.SystemConfigService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ReturnWindowConfigTest extends AbstractIntegrationTest {

    private static final String RETURN_WINDOW = "return_window_days";

    @Autowired
    private ReturnService returnService;

    @Autowired
    private OrderService orderService;

    @Autowired
    private SystemConfigService configService;

    @Autowired
    private SystemConfigRepository configRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Test
    void returnWindowFollowsConfiguredDays() {
        ProductVariant variant = createVariant();
        UUID customerId = UUID.randomUUID();
        Order order = createCompletedOrder(customerId, variant, Instant.now().minus(3, ChronoUnit.DAYS));
        ensureConfigExists();

        try {
            setReturnWindowDays(1);
            assertThatThrownBy(() -> returnService.create(customerId, order.getId(), refundRequest()))
                    .isInstanceOfSatisfying(BadRequestException.class,
                            ex -> assertThat(ex.getCode()).isEqualTo("RETURN_WINDOW_CLOSED"))
                    .hasMessageContaining("within 1 days");
            assertThat(orderService.adminGet(order.getId()).canReturn()).isFalse();

            setReturnWindowDays(7);
            assertThat(orderService.adminGet(order.getId()).canReturn()).isTrue();
            ReturnResponse created = returnService.create(customerId, order.getId(), refundRequest());
            assertThat(created.status()).isEqualTo(ReturnCaseStatus.OPEN);
        } finally {
            setReturnWindowDays(7);
        }
    }

    private void ensureConfigExists() {
        if (configRepository.findById(RETURN_WINDOW).isPresent()) {
            return;
        }
        SystemConfig config = new SystemConfig();
        config.setConfigKey(RETURN_WINDOW);
        config.setConfigValue("7");
        config.setDescription("Return intake window after order completion");
        config.setUpdatedAt(Instant.now());
        configRepository.saveAndFlush(config);
    }

    private void setReturnWindowDays(int days) {
        configService.update(RETURN_WINDOW, String.valueOf(days));
    }

    private ReturnCreateRequest refundRequest() {
        return new ReturnCreateRequest(ReturnCaseType.REFUND, "DEFECT", "Fabric defect", List.of());
    }

    private ProductVariant createVariant() {
        Product product = new Product();
        product.setSlug("window-test-" + UUID.randomUUID());
        product.setName("Window Test Tee");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setBasePriceVnd(100_000L);
        product.setStatus(ProductStatus.ACTIVE);
        product = productRepository.saveAndFlush(product);

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("WIN-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize("M");
        variant.setColor("Black");
        variant.setColorHex("#171717");
        variant.setStockQty(5);
        variant.setReservedQty(0);
        variant.setActive(true);
        return variantRepository.saveAndFlush(variant);
    }

    private Order createCompletedOrder(UUID customerId, ProductVariant variant, Instant completedAt) {
        Order order = new Order();
        order.setOrderCode("ORD-WIN-" + UUID.randomUUID().toString().substring(0, 12));
        order.setCustomerId(customerId);
        order.setRecipientName("Window Buyer");
        order.setRecipientPhone("0900000000");
        order.setShippingAddress("1 Window Street, District 1, HCMC");
        order.setPaymentMethod(PaymentMethod.COD);
        order.setPaymentStatus(PaymentStatus.PAID);
        order.setStatus(OrderStatus.COMPLETED);
        order.setSubtotalVnd(100_000L);
        order.setDiscountVnd(0);
        order.setTotalVnd(100_000L);
        order.setCompletedAt(completedAt);
        OrderItem item = new OrderItem();
        item.setVariant(variant);
        item.setProductNameSnapshot("Window Test Tee");
        item.setSkuSnapshot(variant.getSku());
        item.setSizeSnapshot(variant.getSize());
        item.setColorSnapshot(variant.getColor());
        item.setUnitPriceVnd(100_000L);
        item.setQuantity(1);
        order.addItem(item);
        return orderRepository.saveAndFlush(order);
    }
}
