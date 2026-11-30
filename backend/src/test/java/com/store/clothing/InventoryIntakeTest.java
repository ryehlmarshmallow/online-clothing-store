package com.store.clothing;

import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.StockMovement;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.StockMovementType;
import com.store.clothing.dto.request.StockIntakeRequest;
import com.store.clothing.dto.response.StockMovementResponse;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.StockMovementRepository;
import com.store.clothing.service.InventoryService;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Regression test for the stock-intake response mapping. The guarded native stock update clears the
 * persistence context, so the response must be built from a reloaded variant inside the transaction;
 * otherwise mapping the product name throws LazyInitializationException and the endpoint returns 500.
 */
class InventoryIntakeTest extends AbstractIntegrationTest {

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private StockMovementRepository movementRepository;

    @Test
    void intakeReturnsProductSnapshotAndWritesAnAuditedMovement() {
        Product product = createProduct();
        ProductVariant variant = createVariant(product);
        UUID staffId = UUID.randomUUID();

        StockMovementResponse response = inventoryService.intake(
            new StockIntakeRequest(variant.getId(), 7, "PO-2026-099", "Warehouse receipt"), staffId);

        assertThat(response.productName()).isEqualTo("Intake Test Tee");
        assertThat(response.sku()).isEqualTo(variant.getSku());
        assertThat(response.size()).isEqualTo("M");
        assertThat(response.color()).isEqualTo("Black");
        assertThat(response.movementType()).isEqualTo(StockMovementType.INTAKE);
        assertThat(response.quantityDelta()).isEqualTo(7);
        assertThat(response.referenceCode()).isEqualTo("PO-2026-099");
        assertThat(response.performedBy()).isEqualTo(staffId);

        ProductVariant reloaded = variantRepository.findById(variant.getId()).orElseThrow();
        assertThat(reloaded.getStockQty()).isEqualTo(12);

        List<StockMovement> movements = movementRepository.findAll().stream()
            .filter(movement -> movement.getVariant().getId().equals(variant.getId()))
            .toList();
        assertThat(movements).hasSize(1);
        assertThat(movements.getFirst().getMovementType()).isEqualTo(StockMovementType.INTAKE);
    }

    private Product createProduct() {
        Product product = new Product();
        product.setSlug("intake-test-" + UUID.randomUUID());
        product.setName("Intake Test Tee");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setBasePriceVnd(150_000L);
        product.setStatus(ProductStatus.ACTIVE);
        return productRepository.saveAndFlush(product);
    }

    private ProductVariant createVariant(Product product) {
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("INT-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize("M");
        variant.setColor("Black");
        variant.setColorHex("#171717");
        variant.setStockQty(5);
        variant.setReservedQty(0);
        variant.setActive(true);
        return variantRepository.saveAndFlush(variant);
    }
}
