package com.store.clothing;

import com.store.clothing.common.OperatingHoursCalculator;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class OperatingHoursCalculatorTest {

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final LocalTime OPEN = LocalTime.of(9, 0);
    private static final LocalTime CLOSE = LocalTime.of(21, 0);
    private static final Duration TWO_HOURS = Duration.ofHours(2);

    @Test
    void holdStartsImmediatelyInsideOperatingHours() {
        ZonedDateTime start = at(2026, 11, 25, 10, 15);
        ZonedDateTime expiry = OperatingHoursCalculator.calculateExpiry(start, TWO_HOURS, OPEN, CLOSE);
        assertThat(expiry).isEqualTo(at(2026, 11, 25, 12, 15));
    }

    @Test
    void holdBeforeOpeningClampsToNineThenCountsTwoHours() {
        ZonedDateTime start = at(2026, 11, 25, 8, 0);
        ZonedDateTime expiry = OperatingHoursCalculator.calculateExpiry(start, TWO_HOURS, OPEN, CLOSE);
        assertThat(expiry).isEqualTo(at(2026, 11, 25, 11, 0));
    }

    @Test
    void holdAtClosingCarriesToNineNextDay() {
        ZonedDateTime start = at(2026, 11, 25, 21, 0);
        ZonedDateTime expiry = OperatingHoursCalculator.calculateExpiry(start, TWO_HOURS, OPEN, CLOSE);
        assertThat(expiry).isEqualTo(at(2026, 11, 26, 11, 0));
    }

    @Test
    void holdLateEveningCarriesRemainderPastClosing() {
        ZonedDateTime start = at(2026, 11, 25, 20, 30);
        ZonedDateTime expiry = OperatingHoursCalculator.calculateExpiry(start, TWO_HOURS, OPEN, CLOSE);
        assertThat(expiry).isEqualTo(at(2026, 11, 26, 10, 30));
    }

    @Test
    void holdExactlyAtOpeningEndsAtEleven() {
        ZonedDateTime start = at(2026, 11, 25, 9, 0);
        ZonedDateTime expiry = OperatingHoursCalculator.calculateExpiry(start, TWO_HOURS, OPEN, CLOSE);
        assertThat(expiry).isEqualTo(at(2026, 11, 25, 11, 0));
    }

    @Test
    void holdLongerThanOneDayCarriesOverMultipleDays() {
        ZonedDateTime start = at(2026, 11, 25, 20, 0);
        ZonedDateTime expiry = OperatingHoursCalculator.calculateExpiry(start, Duration.ofHours(15), OPEN, CLOSE);
        assertThat(expiry).isEqualTo(at(2026, 11, 27, 11, 0));
    }

    @Test
    void zeroHoldReturnsClampedOpeningTime() {
        ZonedDateTime start = at(2026, 11, 25, 8, 0);
        ZonedDateTime expiry = OperatingHoursCalculator.calculateExpiry(start, Duration.ZERO, OPEN, CLOSE);
        assertThat(expiry).isEqualTo(at(2026, 11, 25, 9, 0));
    }

    @Test
    void holdBeforeClosingByOneMinuteCarriesRemainingMinutes() {
        ZonedDateTime start = at(2026, 11, 25, 20, 59);
        ZonedDateTime expiry = OperatingHoursCalculator.calculateExpiry(start, TWO_HOURS, OPEN, CLOSE);
        assertThat(expiry).isEqualTo(at(2026, 11, 26, 10, 59));
    }

    private ZonedDateTime at(int year, int month, int day, int hour, int minute) {
        return LocalDateTime.of(year, month, day, hour, minute).atZone(ZONE);
    }
}
