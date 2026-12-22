package com.store.clothing.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record VariantUpsertRequest(
        UUID id,

        @NotBlank(message = "SKU is required")
        @Size(max = 80)
        String sku,

        @NotBlank(message = "Size is required")
        @Pattern(regexp = "^(XS|S|M|L|XL|XXL)$", message = "Size must be XS, S, M, L, XL, or XXL")
        String size,

        @NotBlank(message = "Color is required")
        @Size(max = 40)
        String color,

        @Pattern(regexp = "^#([0-9a-fA-F]{6})$", message = "Color hex must use #RRGGBB")
        String colorHex,

        @Min(value = 0, message = "Price override cannot be negative")
        Long priceOverrideVnd,

        @Min(value = 0, message = "Stock cannot be negative")
        int stockQty,

        @NotNull
        Boolean active
) {
}
