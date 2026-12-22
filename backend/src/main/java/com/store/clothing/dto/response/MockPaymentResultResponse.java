package com.store.clothing.dto.response;

import java.util.UUID;

public record MockPaymentResultResponse(
        UUID transactionId,
        String status,
        boolean duplicate,
        String message,
        String targetReference
) {
}
