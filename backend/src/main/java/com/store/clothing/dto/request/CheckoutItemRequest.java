package com.store.clothing.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record CheckoutItemRequest(
        @NotNull(message = "Variant is required")
        UUID variantId,

        @Min(value = 1, message = "Quantity must be at least 1")
        @Max(value = 10, message = "Quantity per item is limited to 10")
        int quantity
) {
}
