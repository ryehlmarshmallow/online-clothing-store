package com.store.clothing.service;

import com.store.clothing.adapter.storage.StorageAdapter;
import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.ConflictException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.common.PlaceholderImageFactory;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.StockMovement;
import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.StockMovementType;
import com.store.clothing.dto.request.ProductUpsertRequest;
import com.store.clothing.dto.request.VariantUpsertRequest;
import com.store.clothing.dto.response.ProductDetailResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.StockMovementRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProductAdminService {

    private final ProductRepository productRepository;
    private final ProductVariantRepository variantRepository;
    private final StockMovementRepository movementRepository;
    private final ApprovalRequestRepository approvalRepository;
    private final StorageAdapter storageAdapter;
    private final PlaceholderImageFactory placeholderImageFactory;

    @Transactional
    public ProductDetailResponse create(ProductUpsertRequest request, UUID actorId) {
        String slug = request.slug().trim();
        if (productRepository.existsBySlug(slug)) {
            throw new ConflictException("SLUG_EXISTS", "A product with this slug already exists");
        }
        validateVariants(request.variants());
        //noinspection ExtractMethodRecommender — keep the create aggregate mapping in one readable block.
        Product product = new Product();
        product.setSlug(slug);
        product.setName(request.name().trim());
        product.setCategory(request.category().trim());
        product.setDescription(request.description());
        product.setFabricSpecs(request.fabricSpecs());
        product.setSizeChartJson(request.sizeChartJson());
        product.setBasePriceVnd(request.basePriceVnd());
        product.setStatus(request.status());
        product.setThumbnailKey(request.thumbnailKey());
        product.setGarmentTryOnKey(request.garmentTryOnKey());
        ensureImages(product, request.variants());
        product = productRepository.save(product);

        List<ProductVariant> created = new ArrayList<>();
        for (VariantUpsertRequest input : request.variants()) {
            ProductVariant variant = new ProductVariant();
            variant.setProduct(product);
            applyVariant(variant, input);
            variant.setStockQty(input.stockQty());
            product.getVariants().add(variant);
            created.add(variant);
        }
        product = productRepository.save(product);
        for (ProductVariant variant : created) {
            recordIntake(variant, variant.getStockQty(), "INITIAL", actorId);
        }
        return ProductDetailResponse.from(product);
    }

    @Transactional
    public ProductDetailResponse update(UUID productId, ProductUpsertRequest request, Role actorRole, UUID actorId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new NotFoundException("Product not found"));
        String slug = request.slug().trim();
        if (!slug.equals(product.getSlug()) && productRepository.existsBySlug(slug)) {
            throw new ConflictException("SLUG_EXISTS", "A product with this slug already exists");
        }
        validateVariants(request.variants());
        boolean priceChanged = request.basePriceVnd() != product.getBasePriceVnd();
        if (priceChanged && actorRole == Role.STAFF) {
            ApprovalRequest approval = new ApprovalRequest();
            approval.setRequestType(ApprovalType.PRICE_CHANGE);
            approval.setTargetEntity("PRODUCT");
            approval.setTargetId(product.getId());
            approval.setPayloadJson("{\"productId\":\"" + product.getId() + "\",\"price\":"
                    + request.basePriceVnd() + "}");
            approval.setJustification("Price change for " + product.getName());
            approval.setRequestedBy(actorId);
            approval.setStatus(ApprovalStatus.PENDING);
            approval.setCreatedAt(Instant.now());
            approvalRepository.save(approval);
        } else {
            product.setBasePriceVnd(request.basePriceVnd());
        }
        product.setSlug(slug);
        product.setName(request.name().trim());
        product.setCategory(request.category().trim());
        product.setDescription(request.description());
        product.setFabricSpecs(request.fabricSpecs());
        product.setSizeChartJson(request.sizeChartJson());
        product.setStatus(request.status());
        if (request.thumbnailKey() != null && !request.thumbnailKey().isBlank()) {
            product.setThumbnailKey(request.thumbnailKey());
        }
        if (request.garmentTryOnKey() != null && !request.garmentTryOnKey().isBlank()) {
            product.setGarmentTryOnKey(request.garmentTryOnKey());
        }
        ensureImages(product, request.variants());

        Map<UUID, ProductVariant> existing = new HashMap<>();
        for (ProductVariant variant : product.getVariants()) {
            existing.put(variant.getId(), variant);
        }
        Set<UUID> retained = new HashSet<>();
        List<ProductVariant> newVariants = new ArrayList<>();
        for (VariantUpsertRequest input : request.variants()) {
            if (input.id() != null) {
                ProductVariant variant = existing.get(input.id());
                if (variant == null) {
                    throw new BadRequestException("VARIANT_NOT_FOUND", "Variant does not belong to this product");
                }
                applyVariantForActor(variant, input, actorRole, actorId);
                retained.add(variant.getId());
            } else {
                ProductVariant variant = new ProductVariant();
                variant.setProduct(product);
                applyVariant(variant, input);
                variant.setStockQty(input.stockQty());
                product.getVariants().add(variant);
                newVariants.add(variant);
            }
        }
        for (ProductVariant variant : existing.values()) {
            if (!retained.contains(variant.getId())) {
                variant.setActive(false);
            }
        }
        if (product.getVariants().stream().noneMatch(ProductVariant::isActive)) {
            throw new BadRequestException("At least one variant must remain active");
        }
        product = productRepository.save(product);
        for (ProductVariant variant : newVariants) {
            recordIntake(variant, variant.getStockQty(), "PRODUCT_UPDATE", actorId);
        }
        return ProductDetailResponse.from(product);
    }

    @Transactional
    public ProductDetailResponse addVariant(UUID productId, VariantUpsertRequest request, UUID actorId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new NotFoundException("Product not found"));
        validateVariant(request);
        if (variantRepository.findBySku(request.sku().trim()).isPresent()) {
            throw new ConflictException("SKU_EXISTS", "A variant with this SKU already exists");
        }
        boolean duplicate = product.getVariants().stream()
                .anyMatch(v -> v.getSize().equals(request.size()) && v.getColor().equalsIgnoreCase(request.color()));
        if (duplicate) {
            throw new ConflictException("VARIANT_EXISTS", "A variant with this size and colour already exists");
        }
        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        applyVariant(variant, request);
        variant.setStockQty(request.stockQty());
        product.getVariants().add(variant);
        product = productRepository.save(product);
        recordIntake(variant, variant.getStockQty(), "VARIANT_ADDED", actorId);
        return ProductDetailResponse.from(product);
    }

    @Transactional
    public ProductDetailResponse updateVariant(UUID productId, UUID variantId, VariantUpsertRequest request,
                                               Role actorRole, UUID actorId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new NotFoundException("Product not found"));
        ProductVariant variant = product.getVariants().stream()
                .filter(v -> v.getId().equals(variantId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Variant not found"));
        validateVariant(request);
        if (variantRepository.findBySku(request.sku().trim())
                .filter(other -> !other.getId().equals(variantId))
                .isPresent()) {
            throw new ConflictException("SKU_EXISTS", "A variant with this SKU already exists");
        }
        boolean duplicate = product.getVariants().stream()
                .anyMatch(other -> !other.getId().equals(variantId)
                        && other.getSize().equals(request.size())
                        && other.getColor().equalsIgnoreCase(request.color()));
        if (duplicate) {
            throw new ConflictException("VARIANT_EXISTS", "A variant with this size and colour already exists");
        }
        applyVariantForActor(variant, request, actorRole, actorId);
        productRepository.save(product);
        return ProductDetailResponse.from(product);
    }

    @Transactional(readOnly = true)
    public ProductDetailResponse get(UUID productId) {
        return productRepository.findById(productId)
                .map(ProductDetailResponse::from)
                .orElseThrow(() -> new NotFoundException("Product not found"));
    }

    private void applyVariant(ProductVariant variant, VariantUpsertRequest input) {
        variant.setSku(input.sku().trim());
        variant.setSize(input.size());
        variant.setColor(input.color().trim());
        variant.setColorHex(input.colorHex());
        variant.setPriceOverrideVnd(input.priceOverrideVnd());
        variant.setActive(input.active() == null || input.active());
    }

    private void applyVariantForActor(ProductVariant variant, VariantUpsertRequest input,
                                      Role actorRole, UUID actorId) {
        Long previousPrice = variant.getPriceOverrideVnd();
        applyVariant(variant, input);
        if (actorRole != Role.STAFF || Objects.equals(previousPrice, input.priceOverrideVnd())) {
            return;
        }
        variant.setPriceOverrideVnd(previousPrice);
        if (input.priceOverrideVnd() == null) {
            throw new BadRequestException("PRICE_CHANGE_APPROVAL_REQUIRED",
                    "Staff cannot remove a price override; a manager must do it");
        }
        requestVariantPriceChange(variant, input.priceOverrideVnd(), actorId);
    }

    private void requestVariantPriceChange(ProductVariant variant, long newPrice, UUID actorId) {
        ApprovalRequest approval = new ApprovalRequest();
        approval.setRequestType(ApprovalType.PRICE_CHANGE);
        approval.setTargetEntity("VARIANT");
        approval.setTargetId(variant.getId());
        approval.setPayloadJson("{\"variantId\":\"" + variant.getId() + "\",\"price\":" + newPrice + "}");
        approval.setJustification("Price override change for " + variant.getSku());
        approval.setRequestedBy(actorId);
        approval.setStatus(ApprovalStatus.PENDING);
        approval.setCreatedAt(Instant.now());
        approvalRepository.save(approval);
    }

    private void validateVariants(List<VariantUpsertRequest> variants) {
        if (variants == null || variants.isEmpty()) {
            throw new BadRequestException("At least one variant is required");
        }
        Set<String> skus = new HashSet<>();
        Set<String> combos = new HashSet<>();
        for (VariantUpsertRequest variant : variants) {
            validateVariant(variant);
            if (!skus.add(variant.sku().trim())) {
                throw new BadRequestException("Duplicate SKU in variant matrix: " + variant.sku());
            }
            if (!combos.add(variant.size() + "|" + variant.color().trim().toLowerCase())) {
                throw new BadRequestException("Duplicate size and colour combination: "
                        + variant.size() + " / " + variant.color());
            }
            if (variant.id() != null) {
                if (variantRepository.findBySku(variant.sku().trim())
                        .filter(existing -> !existing.getId().equals(variant.id()))
                        .isPresent()) {
                    throw new ConflictException("SKU_EXISTS", "SKU already exists: " + variant.sku());
                }
            } else if (variantRepository.findBySku(variant.sku().trim()).isPresent()) {
                throw new ConflictException("SKU_EXISTS", "SKU already exists: " + variant.sku());
            }
        }
    }

    @SuppressWarnings("ConstantValue")
    private void validateVariant(VariantUpsertRequest variant) {
        if (variant.sku() == null || variant.sku().isBlank()) {
            throw new BadRequestException("SKU cannot be blank");
        }
        // Bean Validation already rejects negative stock; kept as a defensive guard for
        // internal callers that bypass @Valid. IntelliJ's annotation-aware dataflow
        // treats @Min(0) as a contract and flags the guard as unreachable.
        if (variant.stockQty() < 0) {
            throw new BadRequestException("Stock cannot be negative");
        }
    }

    private void ensureImages(Product product, List<VariantUpsertRequest> variants) {
        String thumbnailKey = product.getThumbnailKey();
        String tryOnKey = product.getGarmentTryOnKey();
        boolean hasThumbnail = thumbnailKey != null && !thumbnailKey.isBlank();
        boolean hasTryOn = tryOnKey != null && !tryOnKey.isBlank();
        if (hasThumbnail && hasTryOn) {
            return;
        }
        // Admin-created products may supply only the card image. The try-on adapter cannot read a
        // blank garment key, so reuse the thumbnail instead of failing later during inference.
        if (hasThumbnail) {
            product.setGarmentTryOnKey(thumbnailKey);
            return;
        }
        if (hasTryOn) {
            product.setThumbnailKey(tryOnKey);
            return;
        }
        String colorHex = variants.isEmpty() || variants.getFirst().colorHex() == null
                ? "#8A8A8A" : variants.getFirst().colorHex();
        String mainKey = "public/products/" + product.getSlug() + "/main.png";
        String garmentKey = "public/products/" + product.getSlug() + "/tryon.png";
        try {
            storageAdapter.putObject(mainKey, placeholderImageFactory.lookbook(
                    product.getName(), product.getCategory(), product.getBasePriceVnd(), colorHex, "MAIN"), "image/png");
            storageAdapter.putObject(garmentKey, placeholderImageFactory.garment(
                    product.getName(), product.getCategory(), product.getBasePriceVnd(), colorHex), "image/png");
            product.setThumbnailKey(mainKey);
            product.setGarmentTryOnKey(garmentKey);
        } catch (RuntimeException ignored) {
            product.setThumbnailKey(mainKey);
            product.setGarmentTryOnKey(garmentKey);
        }
    }

    private void recordIntake(ProductVariant variant, int quantity, String reference, UUID actorId) {
        if (quantity <= 0) {
            return;
        }
        StockMovement movement = new StockMovement();
        movement.setVariant(variant);
        movement.setMovementType(StockMovementType.INTAKE);
        movement.setQuantityDelta(quantity);
        movement.setReferenceCode(reference);
        movement.setNote("Initial stock for new variant");
        movement.setPerformedBy(actorId);
        movementRepository.save(movement);
    }
}
