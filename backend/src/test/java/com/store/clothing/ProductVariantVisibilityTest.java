package com.store.clothing;

import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.dto.response.ProductDetailResponse;
import com.store.clothing.dto.response.ProductSummaryResponse;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.service.ProductService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class ProductVariantVisibilityTest extends AbstractIntegrationTest {

    @Autowired
    private ProductService productService;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Test
    void storefrontHidesInactiveVariantsButAdminStillSeesThem() {
        Product product = new Product();
        product.setSlug("visibility-" + UUID.randomUUID());
        product.setName("Visibility Test Piece");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setBasePriceVnd(200_000);
        product.setStatus(ProductStatus.ACTIVE);
        Product saved = productRepository.saveAndFlush(product);

        ProductVariant active = variant(saved, "M", "Olive", 200_000L, 4, true);
        ProductVariant inactive = variant(saved, "L", "Dead", 100_000L, 9, false);
        variantRepository.saveAllAndFlush(List.of(active, inactive));

        ProductDetailResponse detail = productService.getBySlug(saved.getSlug());
        assertThat(detail.totalAvailableQty()).isEqualTo(4);
        assertThat(detail.minPriceVnd()).isEqualTo(200_000);
        assertThat(detail.colors()).containsExactly("Olive");
        assertThat(detail.sizes()).containsExactly("M");
        assertThat(detail.variants()).hasSize(1);
        assertThat(detail.variants().getFirst().active()).isTrue();

        ProductSummaryResponse summary = productService.list(saved.getSlug(), null, null, null,
                null, null, "featured", 0, 48).content().stream()
                .filter(item -> item.id().equals(saved.getId()))
                .findFirst()
                .orElseThrow();
        assertThat(summary.totalAvailableQty()).isEqualTo(4);
        assertThat(summary.minPriceVnd()).isEqualTo(200_000);
        assertThat(summary.colors()).containsExactly("Olive");
        assertThat(summary.sizes()).containsExactly("M");

        ProductSummaryResponse admin = productService.adminList(saved.getSlug(), null, 0, 100).content().stream()
                .filter(item -> item.id().equals(saved.getId()))
                .findFirst()
                .orElseThrow();
        assertThat(admin.totalAvailableQty()).isEqualTo(13);
        assertThat(admin.minPriceVnd()).isEqualTo(100_000);
        assertThat(admin.colors()).containsExactlyInAnyOrder("Olive", "Dead");
    }

    @Test
    void detailFallsBackToBasePriceWhenNoVariantIsActive() {
        Product product = new Product();
        product.setSlug("visibility-empty-" + UUID.randomUUID());
        product.setName("Visibility Empty Piece");
        product.setCategory("Tops");
        product.setBasePriceVnd(300_000);
        product.setStatus(ProductStatus.ACTIVE);
        product = productRepository.saveAndFlush(product);
        variantRepository.saveAndFlush(variant(product, "M", "Retired", 100_000L, 3, false));

        ProductDetailResponse detail = productService.getBySlug(product.getSlug());
        assertThat(detail.totalAvailableQty()).isZero();
        assertThat(detail.minPriceVnd()).isEqualTo(300_000);
        assertThat(detail.colors()).isEmpty();
        assertThat(detail.variants()).isEmpty();
    }

    private ProductVariant variant(Product product, String size, String color, long priceOverrideVnd,
                                   int stockQty, boolean active) {
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("VIS-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize(size);
        variant.setColor(color);
        variant.setPriceOverrideVnd(priceOverrideVnd);
        variant.setStockQty(stockQty);
        variant.setReservedQty(0);
        variant.setActive(active);
        return variant;
    }
}
