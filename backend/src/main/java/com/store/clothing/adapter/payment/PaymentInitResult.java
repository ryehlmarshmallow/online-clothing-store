package com.store.clothing.adapter.payment;

public record PaymentInitResult(
        String provider,
        String paymentUrl,
        boolean mockSimulator,
        String gatewayTxnRef
) {
}
