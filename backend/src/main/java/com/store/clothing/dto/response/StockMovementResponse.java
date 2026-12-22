package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.StockMovement;
import com.store.clothing.domain.enums.StockMovementType;

import java.time.Instant;
import java.util.UUID;

public record StockMovementResponse(
        UUID id,
        UUID variantId,
        String sku,
        String productName,
        String size,
        String color,
        StockMovementType movementType,
        int quantityDelta,
        String referenceCode,
        String note,
        UUID performedBy,
        Instant createdAt
) {
    public static StockMovementResponse from(StockMovement movement) {
        var variant = movement.getVariant();
        return new StockMovementResponse(
                movement.getId(),
                variant.getId(),
                variant.getSku(),
                variant.getProduct().getName(),
                variant.getSize(),
                variant.getColor(),
                movement.getMovementType(),
                movement.getQuantityDelta(),
                movement.getReferenceCode(),
                movement.getNote(),
                movement.getPerformedBy(),
                movement.getCreatedAt()
        );
    }
}
