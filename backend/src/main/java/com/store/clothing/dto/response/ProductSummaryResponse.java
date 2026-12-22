package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.enums.ProductStatus;

import java.util.Comparator;
import java.util.List;
import java.util.UUID;

public record ProductSummaryResponse(
        UUID id,
        String slug,
        String name,
        String category,
        long basePriceVnd,
        long minPriceVnd,
        String thumbnailKey,
        ProductStatus status,
        int totalAvailableQty,
        List<String> colors,
        List<String> sizes
) {
    public static ProductSummaryResponse from(Product product) {
        return from(product, product.getVariants());
    }

    public static ProductSummaryResponse fromActive(Product product) {
        return from(product, product.getVariants().stream().filter(ProductVariant::isActive).toList());
    }

    private static ProductSummaryResponse from(Product product, List<ProductVariant> variants) {
        long minPrice = product.getBasePriceVnd();
        int available = 0;
        for (ProductVariant variant : variants) {
            long price = variant.getPriceOverrideVnd() != null ? variant.getPriceOverrideVnd() : product.getBasePriceVnd();
            if (price < minPrice) {
                minPrice = price;
            }
            available += Math.max(0, variant.getStockQty() - variant.getReservedQty());
        }
        List<String> colors = variants.stream().map(ProductVariant::getColor).distinct().toList();
        List<String> sizes = variants.stream().map(ProductVariant::getSize).distinct()
                .sorted(sizeComparator()).toList();
        return new ProductSummaryResponse(
                product.getId(),
                product.getSlug(),
                product.getName(),
                product.getCategory(),
                product.getBasePriceVnd(),
                minPrice,
                product.getThumbnailKey(),
                product.getStatus(),
                available,
                colors,
                sizes
        );
    }

    private static Comparator<String> sizeComparator() {
        return Comparator.comparingInt(ProductSummaryResponse::sizeRank);
    }

    private static int sizeRank(String size) {
        return switch (size == null ? "" : size) {
            case "XS" -> 0;
            case "S" -> 1;
            case "M" -> 2;
            case "L" -> 3;
            case "XL" -> 4;
            case "XXL" -> 5;
            default -> 99;
        };
    }
}
