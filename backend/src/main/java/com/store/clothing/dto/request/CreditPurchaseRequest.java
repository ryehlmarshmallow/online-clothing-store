package com.store.clothing.dto.request;

import com.store.clothing.domain.enums.PaymentMethod;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreditPurchaseRequest(
        @NotBlank(message = "Offer code is required")
        String offerCode,

        @NotNull(message = "Payment method is required")
        PaymentMethod paymentMethod
) {
}
