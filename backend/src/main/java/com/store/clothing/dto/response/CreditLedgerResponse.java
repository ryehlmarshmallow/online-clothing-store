package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.CreditLedgerEntry;
import com.store.clothing.domain.enums.LedgerEntryType;

import java.time.Instant;
import java.util.UUID;

public record CreditLedgerResponse(
        UUID id,
        LedgerEntryType entryType,
        int creditsDelta,
        Instant expiresAt,
        String referenceId,
        String note,
        Instant createdAt
) {
    public static CreditLedgerResponse from(CreditLedgerEntry entry) {
        return new CreditLedgerResponse(
                entry.getId(),
                entry.getEntryType(),
                entry.getCreditsDelta(),
                entry.getExpiresAt(),
                entry.getReferenceId(),
                entry.getNote(),
                entry.getCreatedAt()
        );
    }
}
