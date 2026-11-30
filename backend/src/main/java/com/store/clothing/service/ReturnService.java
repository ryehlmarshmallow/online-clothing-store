package com.store.clothing.service;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.ConflictException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.OrderItem;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.ReturnCase;
import com.store.clothing.domain.entity.StockMovement;
import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;
import com.store.clothing.domain.enums.InspectionStatus;
import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.ReturnCaseStatus;
import com.store.clothing.domain.enums.ReturnCaseType;
import com.store.clothing.domain.enums.StockMovementType;
import com.store.clothing.dto.request.ReturnCreateRequest;
import com.store.clothing.dto.request.ReturnInspectRequest;
import com.store.clothing.dto.response.ReturnResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.ReturnCaseRepository;
import com.store.clothing.repository.StockMovementRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReturnService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyMMdd");
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final ReturnCaseRepository returnRepository;
    private final OrderRepository orderRepository;
    private final ApprovalRequestRepository approvalRepository;
    private final ProductVariantRepository variantRepository;
    private final StockMovementRepository stockMovementRepository;
    private final PaymentService paymentService;
    private final LoyaltyService loyaltyService;
    private final SystemConfigService configService;

    @Transactional
    public ReturnResponse create(UUID customerId, UUID orderId, ReturnCreateRequest request) {
        Order order = orderRepository.findById(orderId)
                .filter(o -> customerId.equals(o.getCustomerId()))
                .orElseThrow(() -> new NotFoundException("Order not found"));
        if (order.getStatus() != OrderStatus.COMPLETED || order.getCompletedAt() == null) {
            throw new BadRequestException("RETURN_NOT_ALLOWED", "Only completed orders can be returned");
        }
        int returnWindowDays = Math.max(0, configService.getInt("return_window_days", 7));
        if (order.getCompletedAt().isBefore(Instant.now().minus(Duration.ofDays(returnWindowDays)))) {
            throw new BadRequestException("RETURN_WINDOW_CLOSED",
                    "Returns are accepted within " + returnWindowDays + " days of delivery");
        }
        if (returnRepository.existsByOrderId(orderId)) {
            throw new ConflictException("RETURN_EXISTS", "A return case already exists for this order");
        }
        ReturnCase returnCase = new ReturnCase();
        returnCase.setCaseCode(nextCaseCode());
        returnCase.setOrder(order);
        returnCase.setCaseType(request.caseType());
        returnCase.setReasonCode(request.reasonCode().trim());
        returnCase.setCustomerNote(request.customerNote());
        returnCase.setEvidenceUrlsJson(evidenceJson(request.evidenceUrls()));
        returnCase.setInspectionStatus(InspectionStatus.PENDING);
        returnCase.setStatus(ReturnCaseStatus.OPEN);
        returnCase.setCreatedAt(Instant.now());
        return toResponse(returnRepository.save(returnCase));
    }

    private String evidenceJson(List<String> urls) {
        if (urls == null || urls.isEmpty()) {
            return "[]";
        }
        StringBuilder builder = new StringBuilder("[");
        for (int i = 0; i < urls.size(); i++) {
            if (i > 0) {
                builder.append(',');
            }
            builder.append('"').append(urls.get(i).replace("\"", "\\\"")).append('"');
        }
        return builder.append(']').toString();
    }

    private String nextCaseCode() {
        for (int attempt = 0; attempt < 5; attempt++) {
            StringBuilder suffix = new StringBuilder();
            for (int i = 0; i < 5; i++) {
                suffix.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
            }
            String code = "RET-" + DAY.format(ZonedDateTime.now(VIETNAM)) + "-" + suffix;
            if (returnRepository.findAll().stream().noneMatch(r -> code.equals(r.getCaseCode()))) {
                return code;
            }
        }
        throw new IllegalStateException("Could not generate a return case code");
    }

    @Transactional(readOnly = true)
    public List<ReturnResponse> adminList() {
        return returnRepository.findAllByOrderByCreatedAtDesc().stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<ReturnResponse> customerList(UUID customerId, UUID orderId) {
        Order order = orderRepository.findById(orderId)
                .filter(o -> customerId.equals(o.getCustomerId()))
                .orElseThrow(() -> new NotFoundException("Order not found"));
        return returnRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(r -> r.getOrder().getId().equals(order.getId()))
                .map(this::toResponse).toList();
    }

    @Transactional
    public ReturnResponse inspect(UUID returnId, ReturnInspectRequest request, UUID inspectorId) {
        ReturnCase returnCase = returnRepository.findById(returnId)
                .orElseThrow(() -> new NotFoundException("Return case not found"));
        if (returnCase.getStatus() != ReturnCaseStatus.OPEN) {
            throw new ConflictException("INSPECTION_CLOSED", "This return case has already been inspected");
        }
        if (request.inspectionStatus() == InspectionStatus.PENDING) {
            throw new BadRequestException("INSPECTION_REQUIRED", "Inspection must be PASSED or FAILED");
        }
        returnCase.setInspectionStatus(request.inspectionStatus());
        returnCase.setInspectionNote(request.inspectionNote());
        returnCase.setInspectedBy(inspectorId);
        returnCase.setReplacementVariantId(request.replacementVariantId());
        if (request.inspectionStatus() == InspectionStatus.FAILED) {
            returnCase.setStatus(ReturnCaseStatus.REJECTED);
            return toResponse(returnRepository.save(returnCase));
        }
        if (returnCase.getCaseType() == ReturnCaseType.REFUND) {
            inspectRefund(returnCase, request, inspectorId);
        } else {
            inspectExchange(returnCase, request, inspectorId);
        }
        return toResponse(returnRepository.save(returnCase));
    }

    private void inspectRefund(ReturnCase returnCase, ReturnInspectRequest request, UUID inspectorId) {
        long orderTotal = returnCase.getOrder().getTotalVnd();
        long refundAmount = request.refundAmountVnd() != null ? request.refundAmountVnd() : orderTotal;
        if (refundAmount < 0 || refundAmount > orderTotal) {
            throw new BadRequestException("REFUND_AMOUNT_INVALID",
                    "Refund amount must be between 0 and " + orderTotal + " VND");
        }
        returnCase.setRefundAmountVnd(refundAmount);
        returnCase.setStatus(ReturnCaseStatus.AWAITING_MANAGER);
        ApprovalRequest approval = new ApprovalRequest();
        approval.setRequestType(ApprovalType.REFUND);
        approval.setTargetEntity("RETURN_CASE");
        approval.setTargetId(returnCase.getId());
        approval.setPayloadJson("{\"returnId\":\"" + returnCase.getId() + "\",\"orderId\":\""
                + returnCase.getOrder().getId() + "\",\"amount\":" + refundAmount + "}");
        approval.setJustification("Refund approved at inspection for " + returnCase.getCaseCode());
        approval.setRequestedBy(inspectorId);
        approval.setStatus(ApprovalStatus.PENDING);
        approval.setCreatedAt(Instant.now());
        approvalRepository.save(approval);
    }

    private void inspectExchange(ReturnCase returnCase, ReturnInspectRequest request, UUID inspectorId) {
        UUID replacementVariantId = request.replacementVariantId();
        if (replacementVariantId == null) {
            throw new BadRequestException("REPLACEMENT_VARIANT_REQUIRED",
                    "An exchange requires a replacement variant");
        }
        ProductVariant replacement = variantRepository.findById(replacementVariantId)
                .orElseThrow(() -> new NotFoundException("Replacement variant not found"));
        if (!replacement.isActive()) {
            throw new ConflictException("REPLACEMENT_VARIANT_UNAVAILABLE", "Replacement variant is not active");
        }
        if (replacement.getStockQty() - replacement.getReservedQty() < 1) {
            throw new ConflictException("REPLACEMENT_VARIANT_UNAVAILABLE",
                    "Replacement variant does not have enough stock");
        }
        for (OrderItem item : returnCase.getOrder().getItems()) {
            UUID variantId = item.getVariant().getId();
            int quantity = item.getQuantity();
            variantRepository.restock(variantId, quantity);
            StockMovement movement = new StockMovement();
            movement.setVariant(variantRepository.getReferenceById(variantId));
            movement.setMovementType(StockMovementType.RETURN_RESTOCK);
            movement.setQuantityDelta(quantity);
            movement.setReferenceCode(returnCase.getCaseCode());
            movement.setNote("Restocked after inspected exchange");
            movement.setPerformedBy(inspectorId);
            stockMovementRepository.save(movement);
        }
        if (variantRepository.adjustStock(replacementVariantId, -1) == 0) {
            throw new ConflictException("EXCHANGE_STOCK_UNAVAILABLE",
                    "The replacement variant is no longer available; the exchange was not applied");
        }
        StockMovement deduction = new StockMovement();
        deduction.setVariant(variantRepository.getReferenceById(replacementVariantId));
        deduction.setMovementType(StockMovementType.FULFILL_DEDUCT);
        deduction.setQuantityDelta(-1);
        deduction.setReferenceCode(returnCase.getCaseCode());
        deduction.setNote("Stock deducted for exchange replacement");
        deduction.setPerformedBy(inspectorId);
        stockMovementRepository.save(deduction);
        returnCase.setRefundAmountVnd(null);
        returnCase.setStatus(ReturnCaseStatus.CLOSED);
    }

    @Transactional
    public void finalizeRefund(ReturnCase returnCase, UUID reviewerId, String reviewNote) {
        if (returnCase.getStatus() != ReturnCaseStatus.AWAITING_MANAGER) {
            return;
        }
        Order order = returnCase.getOrder();
        boolean reverseSpend = order.getPaymentStatus() == PaymentStatus.PAID && order.getCustomerId() != null;
        UUID customerId = order.getCustomerId();
        long orderTotal = order.getTotalVnd();
        for (OrderItem item : order.getItems()) {
            UUID variantId = item.getVariant().getId();
            int quantity = item.getQuantity();
            variantRepository.restock(variantId, quantity);
            StockMovement movement = new StockMovement();
            movement.setVariant(variantRepository.getReferenceById(variantId));
            movement.setMovementType(StockMovementType.RETURN_RESTOCK);
            movement.setQuantityDelta(quantity);
            movement.setReferenceCode(returnCase.getCaseCode());
            movement.setNote("Restocked after inspected return");
            movement.setPerformedBy(reviewerId);
            stockMovementRepository.save(movement);
        }
        paymentService.refundOrder(order);
        if (reverseSpend) {
            loyaltyService.reverseSpend(customerId, orderTotal);
        }
        returnCase.setStatus(ReturnCaseStatus.CLOSED);
        returnCase.setInspectionNote((returnCase.getInspectionNote() == null ? "" : returnCase.getInspectionNote() + " | ")
                + (reviewNote == null ? "Refund approved" : reviewNote));
        returnRepository.save(returnCase);
    }

    /**
     * Exchanges are finalized atomically by {@link #inspect}. This method is kept only as an explicit
     * guard: finalizing an exchange again would restock the returned items a second time.
     */
    @Transactional
    public void finalizeExchange(ReturnCase returnCase, UUID reviewerId, String reviewNote) {
        throw new ConflictException("EXCHANGE_FINALIZED_AT_INSPECTION",
                "Exchange " + returnCase.getCaseCode()
                        + " is finalized during inspection and cannot be restocked twice");
    }

    @Transactional
    public void reject(ReturnCase returnCase, UUID reviewerId, String note) {
        returnCase.setStatus(ReturnCaseStatus.REJECTED);
        returnCase.setInspectionNote((returnCase.getInspectionNote() == null ? "" : returnCase.getInspectionNote() + " | ")
                + (note == null ? "Rejected by manager" : note));
        returnRepository.save(returnCase);
    }

    public ReturnResponse toResponse(ReturnCase returnCase) {
        return new ReturnResponse(
                returnCase.getId(),
                returnCase.getCaseCode(),
                returnCase.getOrder().getId(),
                returnCase.getOrder().getOrderCode(),
                returnCase.getCaseType(),
                returnCase.getReasonCode(),
                returnCase.getCustomerNote(),
                returnCase.getInspectionStatus(),
                returnCase.getInspectionNote(),
                returnCase.getRefundAmountVnd(),
                returnCase.getReplacementVariantId(),
                returnCase.getStatus(),
                returnCase.getCreatedAt(),
                returnCase.getUpdatedAt()
        );
    }
}
