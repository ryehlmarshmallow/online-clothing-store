package com.store.clothing.dto.request;

import com.store.clothing.domain.enums.PaymentMethod;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CheckoutRequest(
        @NotEmpty(message = "Cart must contain at least one item")
        @Size(max = 30, message = "A single order supports up to 30 line items")
        List<@Valid CheckoutItemRequest> items,

        @NotBlank(message = "Recipient name is required")
        @Size(max = 120)
        String recipientName,

        @NotBlank(message = "Recipient phone is required")
        @Pattern(regexp = "^0\\d{9}$", message = "Phone number must be a 10-digit Vietnamese number")
        String recipientPhone,

        @NotBlank(message = "Shipping address is required")
        @Size(max = 500)
        String shippingAddress,

        @NotNull(message = "Payment method is required")
        PaymentMethod paymentMethod,

        @Size(max = 40)
        String promotionCode,

        @Size(max = 80)
        String utmSource,

        @Size(max = 80)
        String utmCampaign
) {
}
