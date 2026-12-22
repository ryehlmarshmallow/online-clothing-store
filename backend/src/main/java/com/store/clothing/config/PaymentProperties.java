package com.store.clothing.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.payment")
public record PaymentProperties(
        String provider,
        Vnpay vnpay
) {
    public record Vnpay(
            String tmnCode,
            String hashSecret,
            String payUrl,
            String returnUrl
    ) {
    }
}
