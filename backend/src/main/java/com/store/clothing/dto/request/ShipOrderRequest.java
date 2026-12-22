package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShipOrderRequest(
        @NotBlank(message = "Carrier name is required")
        @Size(max = 80)
        String carrierName,

        @NotBlank(message = "Tracking number is required")
        @Size(max = 80)
        String trackingNumber
) {
}
