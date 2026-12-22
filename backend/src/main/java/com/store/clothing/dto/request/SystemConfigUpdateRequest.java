package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SystemConfigUpdateRequest(
        @NotBlank(message = "Config key is required")
        @Size(max = 80)
        String configKey,

        @NotBlank(message = "Config value is required")
        @Size(max = 500)
        String configValue
) {
}
