package com.store.clothing.dto.response;

import com.store.clothing.domain.enums.TryOnStatus;

import java.time.Instant;
import java.util.UUID;

public record TryOnResponse(
        UUID id,
        UUID productId,
        String productName,
        TryOnStatus status,
        String providerName,
        Integer latencyMs,
        int estimatedCostVnd,
        String errorMessage,
        boolean inputAvailable,
        boolean outputAvailable,
        String inputUrl,
        String outputUrl,
        Instant inputExpiresAt,
        Instant outputExpiresAt,
        Instant createdAt
) {
}
