package com.store.clothing.dto.response;

public record OtpSendResponse(
        boolean sent,
        String devOtpCode,
        long expiresInSeconds
) {
}
