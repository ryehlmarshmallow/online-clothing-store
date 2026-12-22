package com.store.clothing.dto.response;

import java.util.UUID;

public record MockPaymentInfoResponse(
        UUID transactionId,
        String idempotencyKey,
        long amountVnd,
        String status,
        String targetType,
        String targetReference,
        String provider
) {
}
