package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.ProductVariant;

import java.util.UUID;

public record VariantResponse(
        UUID id,
        String sku,
        String size,
        String color,
        String colorHex,
        long priceVnd,
        int stockQty,
        int availableQty,
        boolean active
) {
    public static VariantResponse from(ProductVariant variant) {
        long price = variant.getPriceOverrideVnd() != null
                ? variant.getPriceOverrideVnd()
                : variant.getProduct().getBasePriceVnd();
        return new VariantResponse(
                variant.getId(),
                variant.getSku(),
                variant.getSize(),
                variant.getColor(),
                variant.getColorHex(),
                price,
                variant.getStockQty(),
                Math.max(0, variant.getStockQty() - variant.getReservedQty()),
                variant.isActive()
        );
    }
}
