package com.store.clothing.dto.response;

import java.util.List;

public record CreditBalanceResponse(
        int balance,
        int freeGranted,
        int consumedThisMonth,
        List<CreditLedgerResponse> recentLedger
) {
}
