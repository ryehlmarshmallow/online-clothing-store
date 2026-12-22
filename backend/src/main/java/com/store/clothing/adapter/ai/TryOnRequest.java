package com.store.clothing.adapter.ai;

import java.util.UUID;

public record TryOnRequest(
        UUID userId,
        UUID sessionId,
        String productName,
        String garmentCategory,
        String garmentColorHex,
        byte[] portraitBytes,
        String portraitFilename,
        byte[] garmentBytes,
        int timeoutSeconds
) {
}
