package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreditAdjustmentRequest(
        @NotNull(message = "User is required")
        UUID userId,

        @NotNull(message = "Credit delta is required")
        Integer creditsDelta,

        @NotBlank(message = "Justification is required")
        @Size(max = 1000)
        String justification
) {
}
