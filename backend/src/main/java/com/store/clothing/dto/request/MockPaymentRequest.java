package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record MockPaymentRequest(
        @NotBlank(message = "Idempotency key is required")
        @Size(max = 160)
        String idempotencyKey,

        boolean success,

        @Size(max = 120)
        String gatewayTxnRef,

        @Size(max = 500)
        String note
) {
}
