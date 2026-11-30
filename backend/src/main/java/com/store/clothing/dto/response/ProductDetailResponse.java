package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.enums.ProductStatus;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

public record ProductDetailResponse(
        UUID id,
        String slug,
        String name,
        String category,
        String description,
        String fabricSpecs,
        String sizeChartJson,
        long basePriceVnd,
        long minPriceVnd,
        String thumbnailKey,
        String garmentTryOnKey,
        ProductStatus status,
        List<VariantResponse> variants,
        List<String> colors,
        List<String> sizes,
        int totalAvailableQty,
        Instant createdAt
) {
    public static ProductDetailResponse from(Product product) {
        return from(product, product.getVariants());
    }

    public static ProductDetailResponse fromActive(Product product) {
        return from(product, product.getVariants().stream().filter(ProductVariant::isActive).toList());
    }

    private static ProductDetailResponse from(Product product, List<ProductVariant> source) {
        List<VariantResponse> variants = source.stream()
                .sorted(Comparator.comparingInt((ProductVariant variant) -> sizeRank(variant.getSize()))
                        .thenComparing(ProductVariant::getColor))
                .map(VariantResponse::from).toList();
        long minPrice = variants.stream().mapToLong(VariantResponse::priceVnd).min().orElse(product.getBasePriceVnd());
        int available = variants.stream().mapToInt(VariantResponse::availableQty).sum();
        List<String> colors = source.stream().map(ProductVariant::getColor).distinct().toList();
        List<String> sizes = source.stream().map(ProductVariant::getSize).distinct()
                .sorted(sizeComparator()).toList();
        return new ProductDetailResponse(
                product.getId(),
                product.getSlug(),
                product.getName(),
                product.getCategory(),
                product.getDescription(),
                product.getFabricSpecs(),
                product.getSizeChartJson(),
                product.getBasePriceVnd(),
                minPrice,
                product.getThumbnailKey(),
                product.getGarmentTryOnKey(),
                product.getStatus(),
                variants,
                colors,
                sizes,
                available,
                product.getCreatedAt()
        );
    }

    private static Comparator<String> sizeComparator() {
        return Comparator.comparingInt(ProductDetailResponse::sizeRank);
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
