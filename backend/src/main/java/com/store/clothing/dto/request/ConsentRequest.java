package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ConsentRequest(
        @NotBlank(message = "Policy version is required")
        @Size(max = 30)
        String policyVersion,

        boolean disclaimerAccepted,

        @Size(max = 80)
        String purpose
) {
}
