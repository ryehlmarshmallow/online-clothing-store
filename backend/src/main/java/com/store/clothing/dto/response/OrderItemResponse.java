package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.OrderItem;

import java.util.UUID;

public record OrderItemResponse(
        UUID id,
        UUID variantId,
        String productName,
        String productSlug,
        String thumbnailKey,
        String sku,
        String size,
        String color,
        long unitPriceVnd,
        int quantity,
        long lineTotalVnd
) {
    public static OrderItemResponse from(OrderItem item) {
        var variant = item.getVariant();
        var product = variant.getProduct();
        return new OrderItemResponse(
                item.getId(),
                variant.getId(),
                item.getProductNameSnapshot(),
                product.getSlug(),
                product.getThumbnailKey(),
                item.getSkuSnapshot(),
                item.getSizeSnapshot(),
                item.getColorSnapshot(),
                item.getUnitPriceVnd(),
                item.getQuantity(),
                item.getUnitPriceVnd() * item.getQuantity()
        );
    }
}
