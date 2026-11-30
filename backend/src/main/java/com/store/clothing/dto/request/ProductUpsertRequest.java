package com.store.clothing.dto.request;

import com.store.clothing.domain.enums.ProductStatus;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ProductUpsertRequest(
        @NotBlank(message = "Slug is required")
        @Pattern(regexp = "^[a-z0-9]+(?:-[a-z0-9]+)*$", message = "Slug must be lowercase kebab-case")
        @Size(max = 160)
        String slug,

        @NotBlank(message = "Product name is required")
        @Size(max = 200)
        String name,

        @NotBlank(message = "Category is required")
        @Size(max = 40)
        String category,

        @Size(max = 5000)
        String description,

        @Size(max = 500)
        String fabricSpecs,

        @Size(max = 5000)
        String sizeChartJson,

        @Min(value = 0, message = "Base price cannot be negative")
        long basePriceVnd,

        @Size(max = 300)
        String thumbnailKey,

        @Size(max = 300)
        String garmentTryOnKey,

        @NotNull(message = "Status is required")
        ProductStatus status,

        @NotEmpty(message = "At least one variant is required")
        List<@Valid VariantUpsertRequest> variants
) {
}
