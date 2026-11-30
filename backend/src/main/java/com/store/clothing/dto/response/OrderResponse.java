package com.store.clothing.dto.response;

import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OrderResponse(
        UUID id,
        String orderCode,
        UUID customerId,
        String customerEmail,
        String recipientName,
        String recipientPhone,
        String shippingAddress,
        PaymentMethod paymentMethod,
        PaymentStatus paymentStatus,
        OrderStatus status,
        long subtotalVnd,
        long discountVnd,
        long totalVnd,
        Instant reservationExpiresAt,
        String carrierName,
        String trackingNumber,
        String utmSource,
        String utmCampaign,
        Instant createdAt,
        Instant updatedAt,
        Instant completedAt,
        List<OrderItemResponse> items,
        boolean canCancel,
        boolean canReturn
) {
}
