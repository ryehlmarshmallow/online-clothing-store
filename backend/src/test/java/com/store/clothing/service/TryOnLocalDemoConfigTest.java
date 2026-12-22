package com.store.clothing.service;

import com.store.clothing.config.AiProperties;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class TryOnLocalDemoConfigTest {

    @Test
    void legacyTimeoutIsUpgradedWhenSdCppRunsWithHigherAppTimeout() {
        assertThat(TryOnService.resolveTimeoutSeconds(45, "sd-cpp", 90)).isEqualTo(90);
    }

    @Test
    void legacyTimeoutIsKeptOutsideSdCpp() {
        assertThat(TryOnService.resolveTimeoutSeconds(45, "mock", 90)).isEqualTo(45);
        assertThat(TryOnService.resolveTimeoutSeconds(45, "http", 90)).isEqualTo(45);
    }

    @Test
    void explicitAdminTimeoutIsRespected() {
        assertThat(TryOnService.resolveTimeoutSeconds(60, "sd-cpp", 90)).isEqualTo(60);
        assertThat(TryOnService.resolveTimeoutSeconds(120, "sd-cpp", 90)).isEqualTo(120);
    }

    @Test
    void appTimeoutIsNotAppliedWhenItIsNotHigher() {
        assertThat(TryOnService.resolveTimeoutSeconds(45, "sd-cpp", 45)).isEqualTo(45);
        assertThat(TryOnService.resolveTimeoutSeconds(45, "sd-cpp", 30)).isEqualTo(45);
    }

    @Test
    void zeroEstimatedCostForLocalGpuIsPreserved() {
        AiProperties properties = new AiProperties("sd-cpp", "", "", 90, 0);
        assertThat(properties.estimatedCostVnd()).isZero();
    }
}
