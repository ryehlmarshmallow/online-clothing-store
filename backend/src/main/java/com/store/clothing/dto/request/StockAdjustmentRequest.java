package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record StockAdjustmentRequest(
        @NotNull(message = "Variant is required")
        UUID variantId,

        @NotNull(message = "Quantity delta is required")
        Integer quantityDelta,

        @NotBlank(message = "Reason is required")
        @Size(max = 300)
        String reason,

        @NotBlank(message = "Justification is required")
        @Size(max = 1000)
        String justification
) {
}
