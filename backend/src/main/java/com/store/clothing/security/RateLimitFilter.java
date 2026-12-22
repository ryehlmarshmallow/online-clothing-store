package com.store.clothing.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;

@Component
@RequiredArgsConstructor
public class RateLimitFilter extends OncePerRequestFilter {

    private final RateLimitService rateLimitService;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String path = request.getRequestURI();
        if ("POST".equalsIgnoreCase(request.getMethod())) {
            RateLimitRule rule = ruleFor(path);
            if (rule != null) {
                String key = rule.bucket() + ":" + clientIp(request);
                try {
                    rateLimitService.check(key, rule.limit(), rule.window());
                } catch (RuntimeException ex) {
                    response.setStatus(429);
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.setHeader("Retry-After", "60");
                    response.getWriter().write("{\"status\":429,\"code\":\"RATE_LIMITED\","
                            + "\"message\":\"Too many requests. Please wait and try again.\"}");
                    return;
                }
            }
        }
        filterChain.doFilter(request, response);
    }

    /**
     * The per-path limit rule, or {@code null} when the path is not rate limited.
     */
    private static RateLimitRule ruleFor(String path) {
        return switch (path) {
            case "/api/v1/auth/otp/send" -> new RateLimitRule("otp-send-ip", 12, Duration.ofMinutes(5));
            case "/api/v1/auth/otp/verify" -> new RateLimitRule("otp-verify-ip", 20, Duration.ofMinutes(5));
            case "/api/v1/auth/login" -> new RateLimitRule("login-ip", 10, Duration.ofMinutes(5));
            case "/api/v1/orders/checkout" -> new RateLimitRule("checkout-ip", 20, Duration.ofHours(1));
            case "/api/v1/tryon/generate" -> new RateLimitRule("tryon-ip", 20, Duration.ofHours(1));
            default -> null;
        };
    }

    private record RateLimitRule(String bucket, int limit, Duration window) {
    }

    String clientIp(HttpServletRequest request) {
        // The reverse proxy appends the peer address with $proxy_add_x_forwarded_for, so the
        // rightmost entry is the one written by the nearest trusted proxy. Entries to its left are
        // client-supplied and must not be trusted. X-Real-IP is the proxy's fallback header.
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String[] hops = forwarded.split(",");
            for (int i = hops.length - 1; i >= 0; i--) {
                String candidate = hops[i].trim();
                if (!candidate.isEmpty()) {
                    return candidate;
                }
            }
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }
}
