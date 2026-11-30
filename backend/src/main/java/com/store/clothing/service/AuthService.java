package com.store.clothing.service;

import com.store.clothing.common.ConflictException;
import com.store.clothing.common.UnauthorizedException;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.dto.request.LoginRequest;
import com.store.clothing.dto.request.RegisterRequest;
import com.store.clothing.dto.response.UserResponse;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.security.JwtService;

import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional
    public AuthResult register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ConflictException("EMAIL_IN_USE", "An account with this email already exists");
        }
        if (userRepository.existsByPhone(request.phone())) {
            throw new ConflictException("PHONE_IN_USE", "An account with this phone number already exists");
        }
        User user = new User();
        user.setEmail(email);
        user.setPhone(request.phone());
        user.setFullName(request.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(Role.CUSTOMER);
        user.setVipTier(VipTier.STANDARD);
        user.setActive(true);
        user = userRepository.save(user);
        return new AuthResult(UserResponse.from(user), jwtService.issueToken(user));
    }

    @Transactional(readOnly = true)
    public AuthResult login(LoginRequest request) {
        String identifier = request.email().trim();
        User user = userRepository.findByEmailIgnoreCase(identifier)
                .or(() -> userRepository.findByPhone(identifier))
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));
        if (!user.isActive()) {
            throw new UnauthorizedException("This account is disabled");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password");
        }
        return new AuthResult(UserResponse.from(user), jwtService.issueToken(user));
    }

    @Transactional(readOnly = true)
    public UserResponse me(UUID userId) {
        return userRepository.findById(userId).map(UserResponse::from)
                .orElseThrow(() -> new UnauthorizedException("Account not found"));
    }

    public record AuthResult(UserResponse user, String token) {
    }
}
