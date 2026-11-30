package com.store.clothing.dto.request;

import com.store.clothing.domain.enums.VipTier;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record VipTierUpdateRequest(
        @NotNull(message = "Tier is required")
        VipTier tier,

        @Min(value = 0, message = "Minimum spend cannot be negative")
        long minSpendVnd,

        @Min(value = 0, message = "Discount cannot be negative")
        @Max(value = 50, message = "Tier discount cannot exceed 50 percent")
        int discountPercent
) {
}
