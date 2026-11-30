package com.store.clothing.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.ai")
public record AiProperties(
        String provider,
        String endpoint,
        String apiKey,
        int timeoutSeconds,
        int estimatedCostVnd
) {

    private static final int DEFAULT_TIMEOUT_SECONDS = 90;
    private static final int DEFAULT_ESTIMATED_COST_VND = 400;

    public AiProperties {
        timeoutSeconds = timeoutSeconds > 0 ? timeoutSeconds : DEFAULT_TIMEOUT_SECONDS;
        // Zero is a valid local-GPU estimate and must be preserved so the cost alert stays quiet.
        estimatedCostVnd = estimatedCostVnd < 0 ? DEFAULT_ESTIMATED_COST_VND : estimatedCostVnd;
    }
}
