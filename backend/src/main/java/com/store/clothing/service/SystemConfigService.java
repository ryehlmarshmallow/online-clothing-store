package com.store.clothing.service;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.domain.entity.SystemConfig;
import com.store.clothing.dto.response.ConfigResponse;
import com.store.clothing.repository.SystemConfigRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SystemConfigService {

    private static final DateTimeFormatter HH_MM =
            DateTimeFormatter.ofPattern("HH:mm").withResolverStyle(ResolverStyle.STRICT);

    private final SystemConfigRepository repository;

    @Transactional(readOnly = true)
    public String get(String key, String fallback) {
        return repository.findById(key).map(SystemConfig::getConfigValue).orElse(fallback);
    }

    @Transactional(readOnly = true)
    public int getInt(String key, int fallback) {
        try {
            return Integer.parseInt(get(key, String.valueOf(fallback)));
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    @Transactional(readOnly = true)
    public List<ConfigResponse> list() {
        return repository.findAllByOrderByConfigKeyAsc().stream().map(ConfigResponse::from).toList();
    }

    @Transactional
    public ConfigResponse update(String key, String value) {
        if (value == null || value.isBlank()) {
            throw new BadRequestException("Config value cannot be blank");
        }
        SystemConfig config = repository.findById(key)
                .orElseThrow(() -> new NotFoundException("Config key not found"));
        String normalized = value.trim();
        validate(key, normalized);
        config.setConfigValue(normalized);
        config.setUpdatedAt(Instant.now());
        return ConfigResponse.from(repository.save(config));
    }

    private void validate(String key, String value) {
        switch (key) {
            case "operating_hours_start" -> validateOperatingHour(key, value, "operating_hours_end", false);
            case "operating_hours_end" -> validateOperatingHour(key, value, "operating_hours_start", true);
            case "reservation_hold_minutes", "return_window_days", "ai_monthly_spend_cap_vnd" ->
                    requireIntegerAtLeast(key, value, 0);
            case "ai_timeout_seconds" -> requireIntegerAtLeast(key, value, 1);
            default -> {
                // No validation for other config keys.
            }
        }
    }

    private void validateOperatingHour(String key, String value, String otherKey, boolean updatingEnd) {
        LocalTime time = parseHour(key, value);
        String otherValue = repository.findById(otherKey).map(SystemConfig::getConfigValue).orElse(null);
        if (otherValue == null || otherValue.isBlank()) {
            return;
        }
        LocalTime other;
        try {
            other = LocalTime.parse(otherValue.trim(), HH_MM);
        } catch (DateTimeParseException ex) {
            // A pre-existing invalid value must not block updating the other end of the window.
            return;
        }
        boolean ordered = updatingEnd ? other.isBefore(time) : time.isBefore(other);
        if (!ordered) {
            throw new BadRequestException("INVALID_OPERATING_HOURS",
                    "operating_hours_start must be before operating_hours_end");
        }
    }

    private static LocalTime parseHour(String key, String value) {
        try {
            return LocalTime.parse(value, HH_MM);
        } catch (DateTimeParseException ex) {
            throw new BadRequestException("INVALID_OPERATING_HOURS",
                    key + " must be a 24-hour HH:mm time");
        }
    }

    private static void requireIntegerAtLeast(String key, String value, int min) {
        int parsed;
        try {
            parsed = Integer.parseInt(value);
        } catch (NumberFormatException ex) {
            throw new BadRequestException("INVALID_CONFIG_VALUE",
                    key + " must be an integer >= " + min);
        }
        if (parsed < min) {
            throw new BadRequestException("INVALID_CONFIG_VALUE",
                    key + " must be an integer >= " + min);
        }
    }
}
