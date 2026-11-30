package com.store.clothing;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.ConflictException;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.OrderItem;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.StockMovement;
import com.store.clothing.domain.enums.InspectionStatus;
import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.ReturnCaseStatus;
import com.store.clothing.domain.enums.ReturnCaseType;
import com.store.clothing.domain.enums.StockMovementType;
import com.store.clothing.dto.request.ReturnCreateRequest;
import com.store.clothing.dto.request.ReturnInspectRequest;
import com.store.clothing.dto.response.ReturnResponse;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.ReturnCaseRepository;
import com.store.clothing.repository.StockMovementRepository;
import com.store.clothing.service.ReturnService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ReturnExchangeInventoryTest extends AbstractIntegrationTest {

    @Autowired
    private ReturnService returnService;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private StockMovementRepository stockMovementRepository;

    @Autowired
    private ReturnCaseRepository returnCaseRepository;

    @Test
    void passedExchangeRestocksReturnedVariantAndDeductsReplacement() {
        Product product = createProduct();
        ProductVariant returned = createVariant(product, "M", "Black", 5);
        ProductVariant replacement = createVariant(product, "L", "Black", 3);
        UUID customerId = UUID.randomUUID();
        Order order = createCompletedPaidOrder(customerId, returned, 200_000L);

        ReturnResponse created = returnService.create(customerId, order.getId(),
                new ReturnCreateRequest(ReturnCaseType.EXCHANGE, "SIZE", "Too small", List.of()));
        UUID inspectorId = UUID.randomUUID();
        ReturnResponse inspected = returnService.inspect(created.id(),
                new ReturnInspectRequest(InspectionStatus.PASSED, "Checked", replacement.getId(), 5_000L),
                inspectorId);

        assertThat(inspected.status()).isEqualTo(ReturnCaseStatus.CLOSED);
        assertThat(inspected.refundAmountVnd()).isNull();
        assertThat(inspected.replacementVariantId()).isEqualTo(replacement.getId());
        assertThat(stockOf(returned)).isEqualTo(6);
        assertThat(stockOf(replacement)).isEqualTo(2);

        List<StockMovement> returnedMovements = movementsFor(returned.getId());
        assertThat(returnedMovements).hasSize(1);
        StockMovement restock = returnedMovements.getFirst();
        assertThat(restock.getMovementType()).isEqualTo(StockMovementType.RETURN_RESTOCK);
        assertThat(restock.getQuantityDelta()).isEqualTo(1);
        assertThat(restock.getReferenceCode()).isEqualTo(created.caseCode());
        assertThat(restock.getPerformedBy()).isEqualTo(inspectorId);

        List<StockMovement> replacementMovements = movementsFor(replacement.getId());
        assertThat(replacementMovements).hasSize(1);
        StockMovement deduction = replacementMovements.getFirst();
        assertThat(deduction.getMovementType()).isEqualTo(StockMovementType.FULFILL_DEDUCT);
        assertThat(deduction.getQuantityDelta()).isEqualTo(-1);
        assertThat(deduction.getReferenceCode()).isEqualTo(created.caseCode());
        assertThat(deduction.getPerformedBy()).isEqualTo(inspectorId);
    }

    @Test
    void exchangeWithoutReplacementVariantIsRejectedBeforeAnyStockMoves() {
        Product product = createProduct();
        ProductVariant returned = createVariant(product, "M", "Black", 5);
        UUID customerId = UUID.randomUUID();
        Order order = createCompletedPaidOrder(customerId, returned, 200_000L);
        ReturnResponse created = returnService.create(customerId, order.getId(),
                new ReturnCreateRequest(ReturnCaseType.EXCHANGE, "SIZE", "Too small", List.of()));

        assertThatThrownBy(() -> returnService.inspect(created.id(),
                new ReturnInspectRequest(InspectionStatus.PASSED, "Checked", null, null),
                UUID.randomUUID()))
                .isInstanceOf(BadRequestException.class);

        assertThat(stockOf(returned)).isEqualTo(5);
        assertThat(movementsFor(returned.getId())).isEmpty();
        assertThat(statusOf(created.id())).isEqualTo(ReturnCaseStatus.OPEN);
    }

    @Test
    void exchangeWithSoldOutReplacementLeavesReturnedStockUntouched() {
        Product product = createProduct();
        ProductVariant returned = createVariant(product, "M", "Black", 5);
        ProductVariant soldOut = createVariant(product, "L", "Black", 0);
        UUID customerId = UUID.randomUUID();
        Order order = createCompletedPaidOrder(customerId, returned, 200_000L);
        ReturnResponse created = returnService.create(customerId, order.getId(),
                new ReturnCreateRequest(ReturnCaseType.EXCHANGE, "SIZE", "Too small", List.of()));

        assertThatThrownBy(() -> returnService.inspect(created.id(),
                new ReturnInspectRequest(InspectionStatus.PASSED, "Checked", soldOut.getId(), null),
                UUID.randomUUID()))
                .isInstanceOf(ConflictException.class);

        assertThat(stockOf(returned)).isEqualTo(5);
        assertThat(movementsFor(returned.getId())).isEmpty();
        assertThat(statusOf(created.id())).isEqualTo(ReturnCaseStatus.OPEN);
    }

    private int stockOf(ProductVariant variant) {
        return variantRepository.findById(variant.getId()).orElseThrow().getStockQty();
    }

    private ReturnCaseStatus statusOf(UUID returnId) {
        return returnCaseRepository.findById(returnId).orElseThrow().getStatus();
    }

    private List<StockMovement> movementsFor(UUID variantId) {
        return stockMovementRepository.findAll().stream()
                .filter(movement -> movement.getVariant().getId().equals(variantId))
                .toList();
    }

    private Product createProduct() {
        Product product = new Product();
        product.setSlug("exchange-test-" + UUID.randomUUID());
        product.setName("Exchange Test Tee");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setBasePriceVnd(200_000L);
        product.setStatus(ProductStatus.ACTIVE);
        return productRepository.saveAndFlush(product);
    }

    private ProductVariant createVariant(Product product, String size, String color, int stock) {
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("EXC-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize(size);
        variant.setColor(color);
        variant.setColorHex("#171717");
        variant.setStockQty(stock);
        variant.setReservedQty(0);
        variant.setActive(true);
        return variantRepository.saveAndFlush(variant);
    }

    private Order createCompletedPaidOrder(UUID customerId, ProductVariant variant, long total) {
        Order order = new Order();
        order.setOrderCode("ORD-EXC-" + UUID.randomUUID().toString().substring(0, 12));
        order.setCustomerId(customerId);
        order.setRecipientName("Exchange Buyer");
        order.setRecipientPhone("0900000000");
        order.setShippingAddress("1 Exchange Street, District 1, HCMC");
        order.setPaymentMethod(PaymentMethod.COD);
        order.setPaymentStatus(PaymentStatus.PAID);
        order.setStatus(OrderStatus.COMPLETED);
        order.setSubtotalVnd(total);
        order.setDiscountVnd(0);
        order.setTotalVnd(total);
        order.setCompletedAt(Instant.now().minus(Duration.ofHours(1)));
        OrderItem item = new OrderItem();
        item.setVariant(variant);
        item.setProductNameSnapshot("Exchange Test Tee");
        item.setSkuSnapshot(variant.getSku());
        item.setSizeSnapshot(variant.getSize());
        item.setColorSnapshot(variant.getColor());
        item.setUnitPriceVnd(total);
        item.setQuantity(1);
        order.addItem(item);
        return orderRepository.saveAndFlush(order);
    }
}
