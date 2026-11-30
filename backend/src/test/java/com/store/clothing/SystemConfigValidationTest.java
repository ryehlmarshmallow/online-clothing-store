package com.store.clothing;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.domain.entity.SystemConfig;
import com.store.clothing.dto.response.ConfigResponse;
import com.store.clothing.repository.SystemConfigRepository;
import com.store.clothing.service.SystemConfigService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SystemConfigValidationTest extends AbstractIntegrationTest {

    private static final String START_KEY = "operating_hours_start";
    private static final String END_KEY = "operating_hours_end";

    @Autowired
    private SystemConfigService configService;

    @Autowired
    private SystemConfigRepository configRepository;

    private String originalStart;
    private String originalEnd;

    @BeforeEach
    void resetOperatingHours() {
        originalStart = rawValue(START_KEY, "09:00");
        originalEnd = rawValue(END_KEY, "21:00");
        setRawValue(START_KEY, "09:00");
        setRawValue(END_KEY, "21:00");
    }

    @AfterEach
    void restoreOperatingHours() {
        setRawValue(START_KEY, originalStart);
        setRawValue(END_KEY, originalEnd);
    }

    @Test
    void rejectsNonTimeOperatingHour() {
        assertThatThrownBy(() -> configService.update(START_KEY, "25:00"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("HH:mm");
        assertThatThrownBy(() -> configService.update(START_KEY, "24:00"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("HH:mm");
        assertThat(configService.get(START_KEY, null)).isEqualTo("09:00");
    }

    @Test
    void rejectsStartNotBeforeEnd() {
        assertThatThrownBy(() -> configService.update(START_KEY, "22:00"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("before");
        assertThat(configService.get(START_KEY, null)).isEqualTo("09:00");
    }

    @Test
    void appliesValidOperatingHour() {
        ConfigResponse updated = configService.update(START_KEY, "08:00");
        assertThat(updated.configValue()).isEqualTo("08:00");
        assertThat(configService.get(START_KEY, null)).isEqualTo("08:00");
    }

    @Test
    void rejectsOutOfRangeIntegerGuardrails() {
        assertThatThrownBy(() -> configService.update("return_window_days", "-1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("integer");
        assertThatThrownBy(() -> configService.update("ai_timeout_seconds", "0"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("integer");
        assertThatThrownBy(() -> configService.update("reservation_hold_minutes", "soon"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("integer");
    }

    private String rawValue(String key, String fallback) {
        return configRepository.findById(key).map(SystemConfig::getConfigValue).orElse(fallback);
    }

    private void setRawValue(String key, String value) {
        SystemConfig config = configRepository.findById(key).orElseGet(() -> {
            SystemConfig created = new SystemConfig();
            created.setConfigKey(key);
            created.setDescription("test fixture");
            return created;
        });
        config.setConfigValue(value);
        config.setUpdatedAt(java.time.Instant.now());
        configRepository.saveAndFlush(config);
    }
}
