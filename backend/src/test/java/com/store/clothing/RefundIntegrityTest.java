package com.store.clothing;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.OrderItem;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.ReturnCase;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;
import com.store.clothing.domain.enums.InspectionStatus;
import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.ReturnCaseStatus;
import com.store.clothing.domain.enums.ReturnCaseType;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.dto.request.ReturnCreateRequest;
import com.store.clothing.dto.request.ReturnInspectRequest;
import com.store.clothing.dto.response.ReturnResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.ReturnCaseRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.service.ApprovalService;
import com.store.clothing.service.ReturnService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RefundIntegrityTest extends AbstractIntegrationTest {

    @Autowired
    private ReturnService returnService;

    @Autowired
    private ApprovalService approvalService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private ReturnCaseRepository returnCaseRepository;

    @Autowired
    private ApprovalRequestRepository approvalRepository;

    @Test
    void refundAmountOutsideOrderTotalIsRejected() {
        ProductVariant variant = createVariant();
        UUID customerId = UUID.randomUUID();
        Order order = createCompletedPaidOrder(customerId, variant, 100_000L);
        ReturnResponse created = returnService.create(customerId, order.getId(), refundRequest());

        UUID inspectorId = UUID.randomUUID();
        assertThatThrownBy(() -> returnService.inspect(created.id(),
                new ReturnInspectRequest(InspectionStatus.PASSED, "ok", null, 100_001L), inspectorId))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> returnService.inspect(created.id(),
                new ReturnInspectRequest(InspectionStatus.PASSED, "ok", null, -1L), inspectorId))
                .isInstanceOf(BadRequestException.class);

        assertThat(returnCaseRepository.findById(created.id()).orElseThrow().getStatus())
                .isEqualTo(ReturnCaseStatus.OPEN);
        assertThat(returnCaseRepository.findById(created.id()).orElseThrow().getRefundAmountVnd()).isNull();

        ReturnResponse inspected = returnService.inspect(created.id(),
                new ReturnInspectRequest(InspectionStatus.PASSED, "ok", null, 100_000L), inspectorId);
        assertThat(inspected.status()).isEqualTo(ReturnCaseStatus.AWAITING_MANAGER);
        assertThat(inspected.refundAmountVnd()).isEqualTo(100_000L);
    }

    @Test
    @Transactional
    void finalizeRefundReversesVipSpendAndDowngradesTier() {
        User user = createUser(5_100_000L, VipTier.GOLD);
        ProductVariant variant = createVariant();
        Order order = createCompletedPaidOrder(user.getId(), variant, 3_200_000L);
        ReturnResponse created = returnService.create(user.getId(), order.getId(), refundRequest());
        returnService.inspect(created.id(),
                new ReturnInspectRequest(InspectionStatus.PASSED, "ok", null, 3_200_000L), UUID.randomUUID());

        ReturnCase returnCase = returnCaseRepository.findById(created.id()).orElseThrow();
        returnService.finalizeRefund(returnCase, UUID.randomUUID(), "Manager approved");

        User reloaded = userRepository.findById(user.getId()).orElseThrow();
        assertThat(reloaded.getCumulativeSpendVnd()).isEqualTo(1_900_000L);
        assertThat(reloaded.getVipTier()).isEqualTo(VipTier.STANDARD);
        assertThat(orderRepository.findById(order.getId()).orElseThrow().getPaymentStatus())
                .isEqualTo(PaymentStatus.REFUNDED);
        assertThat(returnCaseRepository.findById(created.id()).orElseThrow().getStatus())
                .isEqualTo(ReturnCaseStatus.CLOSED);
        assertThat(variantRepository.findById(variant.getId()).orElseThrow().getStockQty()).isEqualTo(6);

        // A duplicate finalize call is a no-op: no second restock and no second spend reversal.
        ReturnCase closed = returnCaseRepository.findById(created.id()).orElseThrow();
        returnService.finalizeRefund(closed, UUID.randomUUID(), "duplicate");
        assertThat(variantRepository.findById(variant.getId()).orElseThrow().getStockQty()).isEqualTo(6);
        assertThat(userRepository.findById(user.getId()).orElseThrow().getCumulativeSpendVnd())
                .isEqualTo(1_900_000L);
    }

    @Test
    void orderTargetApprovalReversesSpendOnlyOnce() {
        User user = createUser(3_000_000L, VipTier.SILVER);
        ProductVariant variant = createVariant();
        Order order = createCompletedPaidOrder(user.getId(), variant, 2_500_000L);

        ApprovalRequest approval = orderRefundApproval(order, UUID.randomUUID());
        approvalService.approve(approval.getId(), UUID.randomUUID(), "approved");

        assertThat(userRepository.findById(user.getId()).orElseThrow().getCumulativeSpendVnd())
                .isEqualTo(500_000L);
        assertThat(userRepository.findById(user.getId()).orElseThrow().getVipTier())
                .isEqualTo(VipTier.STANDARD);
        assertThat(orderRepository.findById(order.getId()).orElseThrow().getPaymentStatus())
                .isEqualTo(PaymentStatus.REFUNDED);

        ApprovalRequest duplicate = orderRefundApproval(order, UUID.randomUUID());
        approvalService.approve(duplicate.getId(), UUID.randomUUID(), "duplicate approval");

        assertThat(userRepository.findById(user.getId()).orElseThrow().getCumulativeSpendVnd())
                .isEqualTo(500_000L);
        assertThat(orderRepository.findById(order.getId()).orElseThrow().getPaymentStatus())
                .isEqualTo(PaymentStatus.REFUNDED);
    }

    private ReturnCreateRequest refundRequest() {
        return new ReturnCreateRequest(ReturnCaseType.REFUND, "DEFECT", "Fabric defect", List.of());
    }

    private ApprovalRequest orderRefundApproval(Order order, UUID requester) {
        ApprovalRequest approval = new ApprovalRequest();
        approval.setRequestType(ApprovalType.REFUND);
        approval.setTargetEntity("ORDER");
        approval.setTargetId(order.getId());
        approval.setPayloadJson("{\"orderId\":\"" + order.getId() + "\",\"amount\":" + order.getTotalVnd() + "}");
        approval.setJustification("Refund integrity test " + order.getOrderCode());
        approval.setRequestedBy(requester);
        approval.setStatus(ApprovalStatus.PENDING);
        approval.setCreatedAt(Instant.now());
        return approvalRepository.saveAndFlush(approval);
    }

    private User createUser(long cumulativeSpendVnd, VipTier vipTier) {
        User user = new User();
        user.setEmail("refund-" + UUID.randomUUID() + "@store.local");
        user.setPhone("090" + String.format("%07d",
                Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 10_000_000));
        user.setFullName("Refund Tester");
        user.setPasswordHash("not-used-in-test");
        user.setRole(Role.CUSTOMER);
        user.setPhoneVerified(true);
        user.setActive(true);
        user.setCumulativeSpendVnd(cumulativeSpendVnd);
        user.setVipTier(vipTier);
        return userRepository.saveAndFlush(user);
    }

    private ProductVariant createVariant() {
        Product product = new Product();
        product.setSlug("refund-test-" + UUID.randomUUID());
        product.setName("Refund Test Tee");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setBasePriceVnd(100_000L);
        product.setStatus(ProductStatus.ACTIVE);
        product = productRepository.saveAndFlush(product);

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("REF-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize("M");
        variant.setColor("Black");
        variant.setColorHex("#171717");
        variant.setStockQty(5);
        variant.setReservedQty(0);
        variant.setActive(true);
        return variantRepository.saveAndFlush(variant);
    }

    private Order createCompletedPaidOrder(UUID customerId, ProductVariant variant, long total) {
        Order order = new Order();
        order.setOrderCode("ORD-REF-" + UUID.randomUUID().toString().substring(0, 12));
        order.setCustomerId(customerId);
        order.setRecipientName("Refund Buyer");
        order.setRecipientPhone("0900000000");
        order.setShippingAddress("1 Refund Street, District 1, HCMC");
        order.setPaymentMethod(PaymentMethod.COD);
        order.setPaymentStatus(PaymentStatus.PAID);
        order.setStatus(OrderStatus.COMPLETED);
        order.setSubtotalVnd(total);
        order.setDiscountVnd(0);
        order.setTotalVnd(total);
        order.setCompletedAt(Instant.now().minus(Duration.ofHours(1)));
        OrderItem item = new OrderItem();
        item.setVariant(variant);
        item.setProductNameSnapshot("Refund Test Tee");
        item.setSkuSnapshot(variant.getSku());
        item.setSizeSnapshot(variant.getSize());
        item.setColorSnapshot(variant.getColor());
        item.setUnitPriceVnd(total);
        item.setQuantity(1);
        order.addItem(item);
        return orderRepository.saveAndFlush(order);
    }
}
