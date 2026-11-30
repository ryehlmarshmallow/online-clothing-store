package com.store.clothing.dto.response;

public record CreditPurchaseResponse(
        PaymentInitResponse payment,
        CreditOfferResponse offer
) {
}
