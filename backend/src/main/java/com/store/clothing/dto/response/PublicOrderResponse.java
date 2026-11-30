package com.store.clothing.dto.response;

import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.domain.enums.PaymentStatus;

import java.time.Instant;
import java.util.List;

public record PublicOrderResponse(
        String orderCode,
        OrderStatus status,
        PaymentStatus paymentStatus,
        long totalVnd,
        String recipientName,
        String maskedPhone,
        String maskedAddress,
        String carrierName,
        String trackingNumber,
        Instant reservationExpiresAt,
        Instant createdAt,
        List<OrderItemResponse> items
) {
}
