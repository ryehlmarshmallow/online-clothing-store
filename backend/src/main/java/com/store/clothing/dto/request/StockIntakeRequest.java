package com.store.clothing.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record StockIntakeRequest(
        @NotNull(message = "Variant is required")
        UUID variantId,

        @Min(value = 1, message = "Intake quantity must be at least 1")
        int quantity,

        @Size(max = 80)
        String referenceCode,

        @Size(max = 500)
        String note
) {
}
