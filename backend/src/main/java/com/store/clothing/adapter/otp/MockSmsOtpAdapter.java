package com.store.clothing.adapter.otp;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
@ConditionalOnProperty(name = "app.otp.provider", havingValue = "mock", matchIfMissing = true)
@Slf4j
public class MockSmsOtpAdapter implements SmsOtpAdapter {

    @Override
    public String providerName() {
        return "mock";
    }

    @Override
    public Optional<String> send(String phone, String otpCode) {
        log.info("MOCK SMS OTP for {} is {}", phone, otpCode);
        return Optional.of(otpCode);
    }
}
