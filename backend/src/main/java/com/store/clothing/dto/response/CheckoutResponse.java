package com.store.clothing.dto.response;

public record CheckoutResponse(
        OrderResponse order,
        PaymentInitResponse payment,
        boolean paymentRequired
) {
}
