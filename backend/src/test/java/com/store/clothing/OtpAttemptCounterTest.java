package com.store.clothing;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.domain.entity.OtpVerification;
import com.store.clothing.repository.OtpVerificationRepository;
import com.store.clothing.service.OtpService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OtpAttemptCounterTest extends AbstractIntegrationTest {

    @Autowired
    private OtpService otpService;

    @Autowired
    private OtpVerificationRepository otpRepository;

    @Test
    void wrongCodeAttemptsPersistUntilLockout() {
        String phone = "09" + String.format("%08d",
                Math.floorMod(UUID.randomUUID().getLeastSignificantBits(), 100_000_000L));
        otpService.send(phone, null);

        OtpVerification otp = otpRepository.findTopByPhoneOrderByCreatedAtDesc(phone).orElseThrow();
        String wrongCode = "000000".equals(otp.getOtpCode()) ? "111111" : "000000";
        for (int attempt = 0; attempt < 5; attempt++) {
            assertThatThrownBy(() -> otpService.verify(phone, wrongCode, null))
                    .isInstanceOf(BadRequestException.class)
                    .hasFieldOrPropertyWithValue("code", "OTP_INVALID");
        }

        assertThat(otpRepository.findTopByPhoneOrderByCreatedAtDesc(phone).orElseThrow().getAttempts())
                .isEqualTo(5);
        assertThatThrownBy(() -> otpService.verify(phone, wrongCode, null))
                .isInstanceOf(BadRequestException.class)
                .hasFieldOrPropertyWithValue("code", "OTP_LOCKED");
    }
}
