package com.store.clothing.adapter.delivery;

public interface DeliveryAdapter {

    String providerName();

    String createTrackingNumber(String orderCode);
}
