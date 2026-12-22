package com.store.clothing.dto.response;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record ReportSummaryResponse(
        Instant from,
        Instant to,
        long revenueVnd,
        long creditRevenueVnd,
        long paidOrders,
        long unitsSold,
        double inventoryTurnover,
        long stockOnHand,
        long aiCostVnd,
        double aiCostRatioPercent,
        double aiCostThresholdPercent,
        boolean aiCostAlert,
        long tryOnSessions,
        double tryOnSuccessRatePercent,
        long cancelledOrders,
        List<DailyRevenue> dailyRevenue,
        List<TopProduct> topProducts
) {
    public record DailyRevenue(LocalDate date, long revenueVnd, long orders) {
    }

    public record TopProduct(String name, long units, long revenueVnd) {
    }
}
