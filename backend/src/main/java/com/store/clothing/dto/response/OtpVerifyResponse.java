package com.store.clothing.dto.response;

public record OtpVerifyResponse(
        boolean verified,
        UserResponse user,
        int freeTryOnsGranted
) {
}
