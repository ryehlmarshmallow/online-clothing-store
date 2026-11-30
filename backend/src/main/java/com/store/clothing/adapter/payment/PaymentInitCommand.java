package com.store.clothing.adapter.payment;

import com.store.clothing.domain.enums.PaymentTargetType;

import java.util.UUID;

public record PaymentInitCommand(
        UUID transactionId,
        String idempotencyKey,
        long amountVnd,
        PaymentTargetType targetType,
        String targetReference
) {
}
