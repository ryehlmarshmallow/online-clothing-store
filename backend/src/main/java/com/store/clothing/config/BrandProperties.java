package com.store.clothing.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * User-facing backend brand strings. Defaults reproduce the current storefront brand so a
 * future rename only needs {@code app.brand.*} (or the matching environment variables),
 * never a code change.
 */
@ConfigurationProperties(prefix = "app.brand")
public record BrandProperties(
        String name,
        String headerLabel,
        String supportEmail
) {

    public static final String DEFAULT_NAME = "Northline Studio";
    public static final String DEFAULT_HEADER_LABEL = "CLOTHING STORE";
    public static final String DEFAULT_SUPPORT_EMAIL = "support@store.local";

    public BrandProperties {
        name = isBlank(name) ? DEFAULT_NAME : name.trim();
        headerLabel = isBlank(headerLabel) ? DEFAULT_HEADER_LABEL : headerLabel.trim();
        supportEmail = isBlank(supportEmail) ? DEFAULT_SUPPORT_EMAIL : supportEmail.trim();
    }

    public static BrandProperties defaults() {
        return new BrandProperties(DEFAULT_NAME, DEFAULT_HEADER_LABEL, DEFAULT_SUPPORT_EMAIL);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
