package com.store.clothing.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(
        String secret,
        int ttlHours,
        boolean cookieSecure
) {
}
