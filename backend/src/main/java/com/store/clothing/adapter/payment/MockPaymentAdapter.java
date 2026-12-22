package com.store.clothing.adapter.payment;

import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class MockPaymentAdapter implements PaymentGatewayAdapter {

    @Override
    public String provider() {
        return "mock";
    }

    @Override
    public PaymentInitResult initialize(PaymentInitCommand command) {
        String url = "/payment/mock/" + command.transactionId()
                + "?key=" + command.idempotencyKey();
        return new PaymentInitResult(provider(), url, true, "MOCK-" + command.transactionId());
    }

    @Override
    public boolean verifyCallback(Map<String, String> parameters) {
        return true;
    }
}
