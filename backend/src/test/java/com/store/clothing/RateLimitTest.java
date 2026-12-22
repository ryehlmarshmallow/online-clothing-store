package com.store.clothing;

import com.store.clothing.common.RateLimitException;
import com.store.clothing.security.RateLimitFilter;
import com.store.clothing.security.RateLimitService;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RateLimitTest {

    private final RateLimitService rateLimitService = new RateLimitService();

    @Test
    void clientIpUsesRightmostForwardedForEntry() {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        request.addHeader("X-Forwarded-For", "203.0.113.50, 198.51.100.4, 10.0.0.7");
        request.setRemoteAddr("10.0.0.9");

        assertThat(clientIp(request)).isEqualTo("10.0.0.7");
    }

    @Test
    void clientIpFallsBackToRealIpThenRemoteAddr() {
        MockHttpServletRequest withRealIp = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        withRealIp.addHeader("X-Real-IP", "198.51.100.9");
        withRealIp.setRemoteAddr("10.0.0.9");
        assertThat(clientIp(withRealIp)).isEqualTo("198.51.100.9");

        MockHttpServletRequest direct = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        direct.setRemoteAddr("192.0.2.44");
        assertThat(clientIp(direct)).isEqualTo("192.0.2.44");
    }

    @Test
    void slidingWindowStillRejectsRequestsOverLimit() {
        assertThatCode(() -> rateLimitService.check("window:key", 2, Duration.ofMinutes(1)))
                .doesNotThrowAnyException();
        assertThatCode(() -> rateLimitService.check("window:key", 2, Duration.ofMinutes(1)))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> rateLimitService.check("window:key", 2, Duration.ofMinutes(1)))
                .isInstanceOf(RateLimitException.class);
    }

    @Test
    void purgeStaleRemovesOnlyExpiredBuckets() {
        rateLimitService.check("login-ip:203.0.113.1", 10, Duration.ofMinutes(5));
        rateLimitService.check("checkout-ip:203.0.113.2", 20, Duration.ofHours(1));
        assertThat(trackedKeys()).isEqualTo(2);

        purgeStale(Duration.ofHours(24));
        assertThat(trackedKeys()).isEqualTo(2);

        purgeStale(Duration.ZERO);
        assertThat(trackedKeys()).isZero();
    }

    @Test
    void loginPathIsRateLimitedPerClientIp() throws Exception {
        RateLimitFilter filter = new RateLimitFilter(new RateLimitService());
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        request.setRemoteAddr("198.51.100.10");
        AtomicInteger chainCalls = new AtomicInteger();
        FilterChain chain = (req, res) -> chainCalls.incrementAndGet();

        for (int attempt = 0; attempt < 10; attempt++) {
            MockHttpServletResponse response = new MockHttpServletResponse();
            filter.doFilter(request, response, chain);
            assertThat(response.getStatus()).isEqualTo(200);
        }

        MockHttpServletResponse limited = new MockHttpServletResponse();
        filter.doFilter(request, limited, chain);
        assertThat(limited.getStatus()).isEqualTo(429);
        assertThat(limited.getHeader("Retry-After")).isEqualTo("60");
        assertThat(chainCalls.get()).isEqualTo(10);
    }

    private String clientIp(MockHttpServletRequest request) {
        return ReflectionTestUtils.invokeMethod(new RateLimitFilter(rateLimitService), "clientIp", request);
    }

    private void purgeStale(Duration maxAge) {
        ReflectionTestUtils.invokeMethod(rateLimitService, "purgeStale", maxAge);
    }

    private int trackedKeys() {
        return Objects.requireNonNull(ReflectionTestUtils.<Integer>invokeMethod(rateLimitService, "trackedKeys"));
    }
}
