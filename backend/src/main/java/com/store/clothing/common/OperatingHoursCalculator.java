package com.store.clothing.common;

import java.time.Duration;
import java.time.LocalTime;
import java.time.ZonedDateTime;

/**
 * Counts a hold duration strictly inside daily operating hours. Time before opening
 * is clamped to opening time, time at/after closing is clamped to opening the next day,
 * and any remainder carries over to the next opening.
 */
public final class OperatingHoursCalculator {

    private OperatingHoursCalculator() {
    }

    public static ZonedDateTime calculateExpiry(ZonedDateTime start, Duration hold, LocalTime open, LocalTime close) {
        if (!open.isBefore(close)) {
            throw new IllegalArgumentException("Operating hours open time must be before close time");
        }
        if (hold == null || hold.isNegative()) {
            throw new IllegalArgumentException("Hold duration must be zero or positive");
        }
        ZonedDateTime cursor = start.withNano(0);
        if (cursor.toLocalTime().isBefore(open)) {
            cursor = cursor.toLocalDate().atTime(open).atZone(cursor.getZone());
        } else if (!cursor.toLocalTime().isBefore(close)) {
            cursor = cursor.toLocalDate().plusDays(1).atTime(open).atZone(cursor.getZone());
        }

        long remainingSeconds = hold.getSeconds();
        while (remainingSeconds > 0) {
            ZonedDateTime closingTime = cursor.toLocalDate().atTime(close).atZone(cursor.getZone());
            long availableSeconds = Math.max(0, Duration.between(cursor, closingTime).getSeconds());
            if (remainingSeconds <= availableSeconds) {
                return cursor.plusSeconds(remainingSeconds);
            }
            remainingSeconds -= availableSeconds;
            cursor = cursor.toLocalDate().plusDays(1).atTime(open).atZone(cursor.getZone());
        }
        return cursor;
    }
}
