package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.ConsentRecord;

import java.time.Instant;
import java.util.UUID;

public record ConsentResponse(
        UUID id,
        String policyVersion,
        String purpose,
        Instant consentedAt,
        Instant withdrawnAt,
        boolean active
) {
    public static ConsentResponse from(ConsentRecord record) {
        return new ConsentResponse(
                record.getId(),
                record.getPolicyVersion(),
                record.getPurpose(),
                record.getConsentedAt(),
                record.getWithdrawnAt(),
                record.getWithdrawnAt() == null
        );
    }
}
