package com.store.clothing;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.ConflictException;
import com.store.clothing.common.ForbiddenException;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.dto.request.VariantUpsertRequest;
import com.store.clothing.dto.response.ApprovalResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.service.ApprovalService;
import com.store.clothing.service.ProductAdminService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ApprovalGovernanceTest extends AbstractIntegrationTest {

    @Autowired
    private ProductAdminService productAdminService;

    @Autowired
    private ApprovalService approvalService;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private ApprovalRequestRepository approvalRepository;

    @Test
    void staffVariantPriceOverrideRequiresApprovalAndManagerAppliesIt() {
        Product product = createProduct();
        ProductVariant variant = createVariant(product, "M", "Black", 120_000L);
        UUID staffId = UUID.randomUUID();

        productAdminService.updateVariant(product.getId(), variant.getId(),
                variantRequest(variant, "M", "Black", 1L), Role.STAFF, staffId);

        assertThat(priceOf(variant)).isEqualTo(120_000L);
        List<ApprovalRequest> staffApprovals = priceChangeApprovalsFor(variant.getId());
        assertThat(staffApprovals).hasSize(1);
        ApprovalRequest pending = staffApprovals.getFirst();
        assertThat(pending.getStatus()).isEqualTo(ApprovalStatus.PENDING);
        assertThat(pending.getRequestedBy()).isEqualTo(staffId);
        assertThat(pending.getTargetEntity()).isEqualTo("VARIANT");
        assertThat(pending.getPayloadJson())
                .contains("\"variantId\":\"" + variant.getId() + "\"")
                .contains("\"price\":1");

        productAdminService.updateVariant(product.getId(), variant.getId(),
                variantRequest(variant, "M", "Black", 150_000L), Role.MANAGER, UUID.randomUUID());

        assertThat(priceOf(variant)).isEqualTo(150_000L);
        assertThat(priceChangeApprovalsFor(variant.getId())).hasSize(1);
    }

    @Test
    void requesterCannotApproveOrRejectOwnRequest() {
        Product product = createProduct();
        ProductVariant variant = createVariant(product, "M", "Black", 120_000L);
        UUID requester = UUID.randomUUID();
        UUID reviewer = UUID.randomUUID();

        ApprovalRequest approval = pendingVariantPriceApproval(variant, requester, 90_000L);
        UUID approvalId = approval.getId();

        assertThatThrownBy(() -> approvalService.approve(approvalId, requester, "self approval"))
                .isInstanceOf(ForbiddenException.class);
        assertThat(approvalRepository.findById(approvalId).orElseThrow().getStatus())
                .isEqualTo(ApprovalStatus.PENDING);
        assertThat(priceOf(variant)).isEqualTo(120_000L);

        ApprovalResponse approved = approvalService.approve(approvalId, reviewer, "independent review");
        assertThat(approved.status()).isEqualTo(ApprovalStatus.APPROVED);
        assertThat(priceOf(variant)).isEqualTo(90_000L);

        ApprovalRequest second = pendingVariantPriceApproval(variant, requester, 80_000L);
        assertThatThrownBy(() -> approvalService.reject(second.getId(), requester, "self rejection"))
                .isInstanceOf(ForbiddenException.class);
        assertThat(approvalRepository.findById(second.getId()).orElseThrow().getStatus())
                .isEqualTo(ApprovalStatus.PENDING);
        assertThat(priceOf(variant)).isEqualTo(90_000L);
    }

    @Test
    void updateVariantRejectsBlankSkuAndDuplicateSizeColour() {
        Product product = createProduct();
        ProductVariant blackM = createVariant(product, "M", "Black", null);
        ProductVariant blackL = createVariant(product, "L", "Black", null);

        assertThatThrownBy(() -> productAdminService.updateVariant(product.getId(), blackM.getId(),
                new VariantUpsertRequest(blackM.getId(), "   ", "M", "Black", "#171717", null, 5, true),
                Role.MANAGER, UUID.randomUUID()))
                .isInstanceOf(BadRequestException.class);

        assertThatThrownBy(() -> productAdminService.updateVariant(product.getId(), blackL.getId(),
                new VariantUpsertRequest(blackL.getId(), blackL.getSku(), "M", "Black", "#171717", null, 5, true),
                Role.MANAGER, UUID.randomUUID()))
                .isInstanceOf(ConflictException.class);

        assertThat(variantRepository.findById(blackL.getId()).orElseThrow().getSize()).isEqualTo("L");
        assertThat(variantRepository.findById(blackM.getId()).orElseThrow().getSku()).isEqualTo(blackM.getSku());
    }

    private ApprovalRequest pendingVariantPriceApproval(ProductVariant variant, UUID requester, long price) {
        ApprovalRequest approval = new ApprovalRequest();
        approval.setRequestType(ApprovalType.PRICE_CHANGE);
        approval.setTargetEntity("VARIANT");
        approval.setTargetId(variant.getId());
        approval.setPayloadJson("{\"variantId\":\"" + variant.getId() + "\",\"price\":" + price + "}");
        approval.setJustification("Independent-review test");
        approval.setRequestedBy(requester);
        approval.setStatus(ApprovalStatus.PENDING);
        approval.setCreatedAt(Instant.now());
        return approvalRepository.saveAndFlush(approval);
    }

    private List<ApprovalRequest> priceChangeApprovalsFor(UUID variantId) {
        return approvalRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(approval -> approval.getRequestType() == ApprovalType.PRICE_CHANGE)
                .filter(approval -> variantId.equals(approval.getTargetId()))
                .toList();
    }

    private Long priceOf(ProductVariant variant) {
        return variantRepository.findById(variant.getId()).orElseThrow().getPriceOverrideVnd();
    }

    private VariantUpsertRequest variantRequest(ProductVariant variant, String size, String color, Long priceOverride) {
        return new VariantUpsertRequest(variant.getId(), variant.getSku(), size, color, "#171717",
                priceOverride, variant.getStockQty(), true);
    }

    private Product createProduct() {
        Product product = new Product();
        product.setSlug("approval-test-" + UUID.randomUUID());
        product.setName("Approval Test Tee");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setBasePriceVnd(120_000L);
        product.setStatus(ProductStatus.ACTIVE);
        return productRepository.saveAndFlush(product);
    }

    private ProductVariant createVariant(Product product, String size, String color, Long priceOverride) {
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("APR-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize(size);
        variant.setColor(color);
        variant.setColorHex("#171717");
        variant.setPriceOverrideVnd(priceOverride);
        variant.setStockQty(5);
        variant.setReservedQty(0);
        variant.setActive(true);
        return variantRepository.saveAndFlush(variant);
    }
}
