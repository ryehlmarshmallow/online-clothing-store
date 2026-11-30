package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.Promotion;
import com.store.clothing.domain.enums.PromotionStatus;

import java.time.Instant;
import java.util.UUID;

public record PromotionResponse(
        UUID id,
        String code,
        String name,
        int discountPercent,
        Instant startsAt,
        Instant endsAt,
        PromotionStatus status
) {
    public static PromotionResponse from(Promotion promotion) {
        return new PromotionResponse(
                promotion.getId(),
                promotion.getCode(),
                promotion.getName(),
                promotion.getDiscountPercent(),
                promotion.getStartsAt(),
                promotion.getEndsAt(),
                promotion.getStatus()
        );
    }
}
