package com.store.clothing.service;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.ConflictException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.common.PageResponse;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.StockMovement;
import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;
import com.store.clothing.domain.enums.StockMovementType;
import com.store.clothing.dto.request.StockAdjustmentRequest;
import com.store.clothing.dto.request.StockIntakeRequest;
import com.store.clothing.dto.response.ApprovalResponse;
import com.store.clothing.dto.response.StockMovementResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.StockMovementRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InventoryService {

    private final ProductVariantRepository variantRepository;
    private final StockMovementRepository movementRepository;
    private final ApprovalRequestRepository approvalRepository;

    @Transactional
    public StockMovementResponse intake(StockIntakeRequest request, UUID actorId) {
        ProductVariant variant = variantRepository.findById(request.variantId())
                .orElseThrow(() -> new NotFoundException("Variant not found"));
        variantRepository.restock(variant.getId(), request.quantity());
        // The guarded native update clears the persistence context. Reload the variant (and let the
        // mapper touch its product) inside this transaction, otherwise the response would read a
        // detached proxy and fail with LazyInitializationException.
        ProductVariant reloaded = variantRepository.findById(variant.getId())
                .orElseThrow(() -> new NotFoundException("Variant not found"));
        StockMovement movement = new StockMovement();
        movement.setVariant(reloaded);
        movement.setMovementType(StockMovementType.INTAKE);
        movement.setQuantityDelta(request.quantity());
        movement.setReferenceCode(request.referenceCode());
        movement.setNote(request.note() == null ? "Warehouse stock intake" : request.note());
        movement.setPerformedBy(actorId);
        return StockMovementResponse.from(movementRepository.save(movement));
    }

    @Transactional
    public ApprovalResponse requestAdjustment(StockAdjustmentRequest request, UUID actorId) {
        ProductVariant variant = variantRepository.findById(request.variantId())
                .orElseThrow(() -> new NotFoundException("Variant not found"));
        if (request.quantityDelta() == 0) {
            throw new BadRequestException("Adjustment must change stock by at least 1");
        }
        ApprovalRequest approval = new ApprovalRequest();
        approval.setRequestType(ApprovalType.STOCK_ADJUSTMENT);
        approval.setTargetEntity("VARIANT");
        approval.setTargetId(variant.getId());
        approval.setPayloadJson("{\"variantId\":\"" + variant.getId() + "\",\"delta\":"
                + request.quantityDelta() + ",\"reason\":\"" + escape(request.reason()) + "\"}");
        approval.setJustification(request.justification().trim());
        approval.setRequestedBy(actorId);
        approval.setStatus(ApprovalStatus.PENDING);
        approval.setCreatedAt(Instant.now());
        return toApprovalResponse(approvalRepository.save(approval));
    }

    @Transactional
    public void applyAdjustment(UUID variantId, int delta, UUID reviewerId, String note) {
        ProductVariant variant = variantRepository.findById(variantId)
                .orElseThrow(() -> new NotFoundException("Variant not found"));
        int updated = variantRepository.adjustStock(variantId, delta);
        if (updated == 0) {
            throw new ConflictException("STOCK_ADJUSTMENT_FAILED",
                    "Adjustment would make stock invalid for SKU " + variant.getSku());
        }
        StockMovement movement = new StockMovement();
        movement.setVariant(variant);
        movement.setMovementType(StockMovementType.MANAGER_ADJUST);
        movement.setQuantityDelta(delta);
        movement.setReferenceCode("ADJ-" + UUID.randomUUID().toString().substring(0, 8));
        movement.setNote(note == null ? "Manager approved stock adjustment" : note);
        movement.setPerformedBy(reviewerId);
        movementRepository.save(movement);
    }

    @Transactional(readOnly = true)
    public PageResponse<StockMovementResponse> movements(int page, int pageSize, UUID variantId) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(pageSize, 1, 100));
        var movements = variantId == null
                ? movementRepository.findAllByOrderByCreatedAtDesc(pageable)
                : movementRepository.findByVariantIdOrderByCreatedAtDesc(variantId, pageable);
        return PageResponse.from(movements, StockMovementResponse::from);
    }

    private ApprovalResponse toApprovalResponse(ApprovalRequest approval) {
        return new ApprovalResponse(approval.getId(), approval.getRequestType(), approval.getTargetEntity(),
                approval.getTargetId(), approval.getPayloadJson(), approval.getJustification(),
                approval.getRequestedBy(), approval.getStatus(), approval.getReviewedBy(),
                approval.getReviewNote(), approval.getReviewedAt(), approval.getCreatedAt());
    }

    private String escape(String value) {
        return value == null ? "" : value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
