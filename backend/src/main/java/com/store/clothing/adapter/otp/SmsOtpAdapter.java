package com.store.clothing.adapter.otp;

import java.util.Optional;

public interface SmsOtpAdapter {

    String providerName();

    /**
     * Sends the OTP and returns a development code only when the mock provider is active.
     */
    Optional<String> send(String phone, String otpCode);
}
