package com.store.clothing.controller.storefront;

import com.store.clothing.dto.request.LoginRequest;
import com.store.clothing.dto.request.OtpSendRequest;
import com.store.clothing.dto.request.OtpVerifyRequest;
import com.store.clothing.dto.request.RegisterRequest;
import com.store.clothing.dto.response.OtpSendResponse;
import com.store.clothing.dto.response.OtpVerifyResponse;
import com.store.clothing.dto.response.UserResponse;
import com.store.clothing.security.AuthCookieService;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.AuthService;
import com.store.clothing.service.OtpService;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final OtpService otpService;
    private final AuthCookieService cookieService;

    @PostMapping("/register")
    public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest request,
                                                 HttpServletResponse response) {
        AuthService.AuthResult result = authService.register(request);
        cookieService.attachAccessToken(response, result.token());
        return ResponseEntity.status(HttpStatus.CREATED).body(result.user());
    }

    @PostMapping("/login")
    public ResponseEntity<UserResponse> login(@Valid @RequestBody LoginRequest request,
                                              HttpServletResponse response) {
        AuthService.AuthResult result = authService.login(request);
        cookieService.attachAccessToken(response, result.token());
        return ResponseEntity.ok(result.user());
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Object>> logout(HttpServletResponse response) {
        cookieService.clearAccessToken(response);
        return ResponseEntity.ok(Map.of("loggedOut", true));
    }

    @PostMapping("/otp/send")
    public ResponseEntity<OtpSendResponse> sendOtp(@Valid @RequestBody OtpSendRequest request,
                                                   @AuthenticationPrincipal UserPrincipal principal) {
        UUID userId = principal == null ? null : principal.id();
        return ResponseEntity.ok(otpService.send(request.phone(), userId));
    }

    @PostMapping("/otp/verify")
    public ResponseEntity<OtpVerifyResponse> verifyOtp(@Valid @RequestBody OtpVerifyRequest request,
                                                       @AuthenticationPrincipal UserPrincipal principal) {
        UUID userId = principal == null ? null : principal.id();
        return ResponseEntity.ok(otpService.verify(request.phone(), request.otpCode(), userId));
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(authService.me(principal.id()));
    }
}
