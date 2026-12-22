package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record OtpVerifyRequest(
        @NotBlank(message = "Phone number is required")
        @Pattern(regexp = "^0\\d{9}$", message = "Phone number must be a 10-digit Vietnamese number")
        String phone,

        @NotBlank(message = "OTP code is required")
        @Size(min = 6, max = 6, message = "OTP code must contain 6 digits")
        @Pattern(regexp = "^\\d{6}$", message = "OTP code must contain 6 digits")
        String otpCode
) {
}
