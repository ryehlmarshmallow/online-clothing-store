package com.store.clothing.adapter.delivery;

import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
public class ManualDeliveryAdapter implements DeliveryAdapter {

    @Override
    public String providerName() {
        return "manual";
    }

    @Override
    public String createTrackingNumber(String orderCode) {
        return "MAN-" + orderCode.replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
    }
}
