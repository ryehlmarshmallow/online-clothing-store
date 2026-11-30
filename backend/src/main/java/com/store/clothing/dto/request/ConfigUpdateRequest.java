package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ConfigUpdateRequest(
        @NotBlank(message = "Config value is required")
        @Size(max = 500)
        String configValue
) {
}
