package com.store.clothing.dto.response;

import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;

import java.time.Instant;
import java.util.UUID;

public record ApprovalResponse(
        UUID id,
        ApprovalType requestType,
        String targetEntity,
        UUID targetId,
        String payloadJson,
        String justification,
        UUID requestedBy,
        ApprovalStatus status,
        UUID reviewedBy,
        String reviewNote,
        Instant reviewedAt,
        Instant createdAt
) {
}
