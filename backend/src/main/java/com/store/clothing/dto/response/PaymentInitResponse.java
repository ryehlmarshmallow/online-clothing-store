package com.store.clothing.dto.response;

import java.util.UUID;

public record PaymentInitResponse(
        UUID transactionId,
        String idempotencyKey,
        String provider,
        long amountVnd,
        String status,
        String paymentUrl,
        boolean mockSimulator
) {
}
