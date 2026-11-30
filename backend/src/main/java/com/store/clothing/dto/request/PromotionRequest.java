package com.store.clothing.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public record PromotionRequest(
        @NotBlank(message = "Promotion code is required")
        @Size(max = 40)
        String code,

        @NotBlank(message = "Promotion name is required")
        @Size(max = 160)
        String name,

        @Min(value = 1, message = "Discount must be between 1 and 90 percent")
        @Max(value = 90, message = "Discount must be between 1 and 90 percent")
        int discountPercent,

        @NotNull(message = "Start time is required")
        Instant startsAt,

        @NotNull(message = "End time is required")
        Instant endsAt
) {
}
