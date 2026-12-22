package com.store.clothing.adapter.payment;

import java.util.Map;

public interface PaymentGatewayAdapter {

    String provider();

    PaymentInitResult initialize(PaymentInitCommand command);

    boolean verifyCallback(Map<String, String> parameters);
}
