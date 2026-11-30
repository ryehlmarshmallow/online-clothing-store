package com.store.clothing.service;

import com.store.clothing.adapter.otp.SmsOtpAdapter;
import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.ConflictException;
import com.store.clothing.config.OtpProperties;
import com.store.clothing.domain.entity.OtpVerification;
import com.store.clothing.domain.entity.User;
import com.store.clothing.dto.response.OtpSendResponse;
import com.store.clothing.dto.response.OtpVerifyResponse;
import com.store.clothing.dto.response.UserResponse;
import com.store.clothing.repository.OtpVerificationRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.security.RateLimitService;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OtpService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String MOCK_UNIVERSAL_CODE = "123456";

    private final OtpVerificationRepository otpRepository;
    private final UserRepository userRepository;
    private final SmsOtpAdapter smsOtpAdapter;
    private final OtpProperties properties;
    private final RateLimitService rateLimitService;
    private final CreditService creditService;

    @Transactional
    public OtpSendResponse send(String phone, UUID currentUserId) {
        rateLimitService.check("otp-send:phone:" + phone, 5, Duration.ofMinutes(10));
        if (currentUserId != null) {
            rateLimitService.check("otp-send:user:" + currentUserId, 5, Duration.ofMinutes(10));
        }
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        OtpVerification otp = new OtpVerification();
        otp.setPhone(phone);
        otp.setOtpCode(code);
        otp.setAttempts(0);
        otp.setExpiresAt(Instant.now().plusSeconds((long) properties.ttlMinutes() * 60));
        otp.setCreatedAt(Instant.now());
        if (currentUserId != null) {
            otp.setUserId(currentUserId);
        } else {
            userRepository.findByPhone(phone).ifPresent(user -> otp.setUserId(user.getId()));
        }
        otpRepository.save(otp);
        Optional<String> devCode = smsOtpAdapter.send(phone, code);
        boolean mock = "mock".equalsIgnoreCase(properties.provider());
        return new OtpSendResponse(true, mock ? devCode.orElse(code) : null,
                (long) properties.ttlMinutes() * 60);
    }

    // A wrong code increments the attempt counter before throwing, so that write must be committed
    // for the lockout to work. The PHONE_IN_USE ConflictException still rolls the transaction back.
    @Transactional(noRollbackFor = BadRequestException.class)
    public OtpVerifyResponse verify(String phone, String code, UUID currentUserId) {
        rateLimitService.check("otp-verify:phone:" + phone, 10, Duration.ofMinutes(10));
        OtpVerification otp = otpRepository.findTopByPhoneOrderByCreatedAtDesc(phone)
                .orElseThrow(() -> new BadRequestException("OTP_NOT_FOUND", "Request an OTP before verifying"));
        if (otp.getVerifiedAt() != null) {
            throw new BadRequestException("OTP_ALREADY_USED", "This OTP has already been used");
        }
        if (otp.getExpiresAt().isBefore(Instant.now())) {
            throw new BadRequestException("OTP_EXPIRED", "The OTP has expired. Request a new code.");
        }
        if (otp.getAttempts() >= 5) {
            throw new BadRequestException("OTP_LOCKED", "Too many incorrect attempts. Request a new code.");
        }
        boolean mock = "mock".equalsIgnoreCase(properties.provider());
        boolean matches = otp.getOtpCode().equals(code) || (mock && MOCK_UNIVERSAL_CODE.equals(code));
        if (!matches) {
            otp.setAttempts(otp.getAttempts() + 1);
            otpRepository.save(otp);
            throw new BadRequestException("OTP_INVALID", "The OTP code is incorrect");
        }
        otp.setVerifiedAt(Instant.now());
        otpRepository.save(otp);

        User user = null;
        if (currentUserId != null) {
            user = userRepository.findById(currentUserId).orElse(null);
        }
        if (user == null) {
            user = userRepository.findByPhone(phone).orElse(null);
        }
        if (user == null && otp.getUserId() != null) {
            user = userRepository.findById(otp.getUserId()).orElse(null);
        }
        int granted = 0;
        if (user != null) {
            Optional<User> phoneOwner = userRepository.findByPhone(phone);
            if (phoneOwner.isPresent() && !phoneOwner.get().getId().equals(user.getId())) {
                throw new ConflictException("PHONE_IN_USE", "This phone number belongs to another account");
            }
            user.setPhone(phone);
            user.setPhoneVerified(true);
            userRepository.save(user);
            granted = creditService.grantFreeTryOns(user);
        }
        return new OtpVerifyResponse(true, user == null ? null : UserResponse.from(user), granted);
    }
}
