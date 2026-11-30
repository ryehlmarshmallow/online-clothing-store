package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.SystemConfig;

import java.time.Instant;

public record ConfigResponse(
        String configKey,
        String configValue,
        String description,
        Instant updatedAt
) {
    public static ConfigResponse from(SystemConfig config) {
        return new ConfigResponse(config.getConfigKey(), config.getConfigValue(), config.getDescription(), config.getUpdatedAt());
    }
}
