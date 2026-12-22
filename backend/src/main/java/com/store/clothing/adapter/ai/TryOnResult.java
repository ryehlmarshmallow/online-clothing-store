package com.store.clothing.adapter.ai;

public record TryOnResult(
        byte[] imageBytes,
        String contentType,
        String providerName,
        int latencyMs,
        int estimatedCostVnd
) {
}
