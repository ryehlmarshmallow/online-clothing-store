package com.store.clothing.service;

import com.store.clothing.common.ConflictException;
import com.store.clothing.common.ForbiddenException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.ReturnCase;
import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.ReturnCaseStatus;
import com.store.clothing.dto.response.ApprovalResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.ReturnCaseRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ApprovalService {

    private final ApprovalRequestRepository approvalRepository;
    private final OrderRepository orderRepository;
    private final ReturnCaseRepository returnCaseRepository;
    private final ProductRepository productRepository;
    private final ProductVariantRepository variantRepository;
    private final InventoryService inventoryService;
    private final ReturnService returnService;
    private final PaymentService paymentService;
    private final LoyaltyService loyaltyService;
    private final CreditService creditService;
    private final PromotionService promotionService;

    @Transactional(readOnly = true)
    public List<ApprovalResponse> list(ApprovalStatus status) {
        List<ApprovalRequest> requests = status == null
                ? approvalRepository.findAllByOrderByCreatedAtDesc()
                : approvalRepository.findByStatusOrderByCreatedAtAsc(status);
        return requests.stream().map(this::toResponse).toList();
    }

    @Transactional
    public ApprovalResponse approve(UUID approvalId, UUID reviewerId, String note) {
        ApprovalRequest approval = requirePending(approvalId);
        requireIndependentReviewer(approval, reviewerId);
        approval.setStatus(ApprovalStatus.APPROVED);
        approval.setReviewedBy(reviewerId);
        approval.setReviewNote(note);
        approval.setReviewedAt(Instant.now());
        apply(approval, reviewerId, note);
        return toResponse(approvalRepository.save(approval));
    }

    @Transactional
    public ApprovalResponse reject(UUID approvalId, UUID reviewerId, String note) {
        ApprovalRequest approval = requirePending(approvalId);
        requireIndependentReviewer(approval, reviewerId);
        approval.setStatus(ApprovalStatus.REJECTED);
        approval.setReviewedBy(reviewerId);
        approval.setReviewNote(note);
        approval.setReviewedAt(Instant.now());
        if (approval.getRequestType() == ApprovalType.REFUND
                && "RETURN_CASE".equals(approval.getTargetEntity())
                && approval.getTargetId() != null) {
            returnCaseRepository.findById(approval.getTargetId())
                    .ifPresent(returnCase -> returnService.reject(returnCase, reviewerId, note));
        }
        return toResponse(approvalRepository.save(approval));
    }

    private ApprovalRequest requirePending(UUID approvalId) {
        ApprovalRequest approval = approvalRepository.findById(approvalId)
                .orElseThrow(() -> new NotFoundException("Approval request not found"));
        if (approval.getStatus() != ApprovalStatus.PENDING) {
            throw new ConflictException("APPROVAL_CLOSED", "This approval request has already been reviewed");
        }
        return approval;
    }

    private void requireIndependentReviewer(ApprovalRequest approval, UUID reviewerId) {
        if (approval.getRequestedBy() != null && approval.getRequestedBy().equals(reviewerId)) {
            throw new ForbiddenException("You cannot review an approval request you created");
        }
    }

    private void apply(ApprovalRequest approval, UUID reviewerId, String note) {
        switch (approval.getRequestType()) {
            case REFUND -> applyRefund(approval, reviewerId, note);
            case STOCK_ADJUSTMENT -> applyStockAdjustment(approval, reviewerId, note);
            case PRICE_CHANGE -> applyPriceChange(approval);
            case PROMOTION_ACTIVATION -> {
                if (approval.getTargetId() != null) {
                    promotionService.activate(approval.getTargetId());
                }
            }
            case CREDIT_ADJUSTMENT -> {
                UUID userId = uuidValue(approval.getPayloadJson(), "userId");
                Integer delta = intValue(approval.getPayloadJson(), "delta");
                if (userId != null && delta != null) {
                    creditService.adjust(userId, delta, reviewerId, approval.getJustification());
                }
            }
        }
    }

    private void applyRefund(ApprovalRequest approval, UUID reviewerId, String note) {
        if ("RETURN_CASE".equals(approval.getTargetEntity()) && approval.getTargetId() != null) {
            ReturnCase returnCase = returnCaseRepository.findById(approval.getTargetId())
                    .orElseThrow(() -> new NotFoundException("Return case not found"));
            if (returnCase.getStatus() != ReturnCaseStatus.CLOSED) {
                if (returnCase.getCaseType() == com.store.clothing.domain.enums.ReturnCaseType.EXCHANGE) {
                    returnService.finalizeExchange(returnCase, reviewerId, note);
                } else {
                    returnService.finalizeRefund(returnCase, reviewerId, note);
                }
            }
        } else if (approval.getTargetId() != null) {
            Order order = orderRepository.findById(approval.getTargetId())
                    .orElseThrow(() -> new NotFoundException("Order not found"));
            if (order.getPaymentStatus() != PaymentStatus.REFUNDED) {
                boolean reverseSpend = order.getPaymentStatus() == PaymentStatus.PAID
                        && order.getCustomerId() != null;
                UUID customerId = order.getCustomerId();
                long orderTotal = order.getTotalVnd();
                paymentService.refundOrder(order);
                if (reverseSpend) {
                    loyaltyService.reverseSpend(customerId, orderTotal);
                }
            }
        }
    }

    private void applyStockAdjustment(ApprovalRequest approval, UUID reviewerId, String note) {
        UUID variantId = uuidValue(approval.getPayloadJson(), "variantId");
        Integer delta = intValue(approval.getPayloadJson(), "delta");
        if (variantId == null && approval.getTargetId() != null) {
            variantId = approval.getTargetId();
        }
        if (variantId == null || delta == null) {
            throw new ConflictException("APPROVAL_PAYLOAD_INVALID", "Stock adjustment payload is incomplete");
        }
        inventoryService.applyAdjustment(variantId, delta, reviewerId, note);
    }

    private void applyPriceChange(ApprovalRequest approval) {
        Long price = longValue(approval.getPayloadJson(), "price");
        if (price == null) {
            price = longValue(approval.getPayloadJson(), "basePrice");
        }
        if (price == null || approval.getTargetId() == null) {
            throw new ConflictException("APPROVAL_PAYLOAD_INVALID", "Price change payload is incomplete");
        }
        if ("VARIANT".equals(approval.getTargetEntity())) {
            ProductVariant variant = variantRepository.findById(approval.getTargetId())
                    .orElseThrow(() -> new NotFoundException("Variant not found"));
            variant.setPriceOverrideVnd(price);
            variantRepository.save(variant);
        } else {
            Product product = productRepository.findById(approval.getTargetId())
                    .orElseThrow(() -> new NotFoundException("Product not found"));
            product.setBasePriceVnd(price);
            productRepository.save(product);
        }
    }

    private String stringValue(String json, String key) {
        if (json == null) {
            return null;
        }
        Matcher matcher = Pattern.compile("\"" + Pattern.quote(key) + "\"\\s*:\\s*\"([^\"]*)\"").matcher(json);
        return matcher.find() ? matcher.group(1) : null;
    }

    private UUID uuidValue(String json, String key) {
        String value = stringValue(json, key);
        if (value == null) {
            return null;
        }
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private Integer intValue(String json, String key) {
        Long value = longValue(json, key);
        return value == null ? null : value.intValue();
    }

    private Long longValue(String json, String key) {
        if (json == null) {
            return null;
        }
        Matcher matcher = Pattern.compile("\"" + Pattern.quote(key) + "\"\\s*:\\s*(-?\\d+)").matcher(json);
        return matcher.find() ? Long.parseLong(matcher.group(1)) : null;
    }

    private ApprovalResponse toResponse(ApprovalRequest approval) {
        return new ApprovalResponse(approval.getId(), approval.getRequestType(), approval.getTargetEntity(),
                approval.getTargetId(), approval.getPayloadJson(), approval.getJustification(),
                approval.getRequestedBy(), approval.getStatus(), approval.getReviewedBy(),
                approval.getReviewNote(), approval.getReviewedAt(), approval.getCreatedAt());
    }
}
