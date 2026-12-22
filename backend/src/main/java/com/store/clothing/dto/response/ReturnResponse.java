package com.store.clothing.dto.response;

import com.store.clothing.domain.enums.InspectionStatus;
import com.store.clothing.domain.enums.ReturnCaseStatus;
import com.store.clothing.domain.enums.ReturnCaseType;

import java.time.Instant;
import java.util.UUID;

public record ReturnResponse(
        UUID id,
        String caseCode,
        UUID orderId,
        String orderCode,
        ReturnCaseType caseType,
        String reasonCode,
        String customerNote,
        InspectionStatus inspectionStatus,
        String inspectionNote,
        Long refundAmountVnd,
        UUID replacementVariantId,
        ReturnCaseStatus status,
        Instant createdAt,
        Instant updatedAt
) {
}
