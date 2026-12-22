package com.store.clothing.config;

import com.store.clothing.adapter.storage.StorageAdapter;
import com.store.clothing.common.PlaceholderImageFactory;
import com.store.clothing.domain.entity.CreditOffer;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.Promotion;
import com.store.clothing.domain.entity.StockMovement;
import com.store.clothing.domain.entity.SystemConfig;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.entity.VipTierConfig;
import com.store.clothing.domain.enums.CreditOfferType;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.PromotionStatus;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.StockMovementType;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.repository.CreditOfferRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.PromotionRepository;
import com.store.clothing.repository.StockMovementRepository;
import com.store.clothing.repository.SystemConfigRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.repository.VipTierConfigRepository;
import com.store.clothing.service.CreditService;

import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Component
@Order(10)
@RequiredArgsConstructor
@Slf4j
public class DataSeeder implements ApplicationRunner {

    private static final String DEMO_PASSWORD = "Demo@12345";
    private static final List<String> MEDIA_EXTENSIONS = List.of("jpg", "jpeg", "png");

    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final CreditOfferRepository offerRepository;
    private final VipTierConfigRepository tierRepository;
    private final PromotionRepository promotionRepository;
    private final SystemConfigRepository configRepository;
    private final StockMovementRepository movementRepository;
    private final CreditService creditService;
    private final PasswordEncoder passwordEncoder;
    private final StorageAdapter storageAdapter;
    private final PlaceholderImageFactory placeholderImageFactory;
    private final Environment environment;

    @Override
    @Transactional
    public void run(@NonNull ApplicationArguments args) {
        if (environment.getProperty("app.seed.demo-users", Boolean.class, true)) {
            seedUsers();
        }
        seedProducts();
        seedCreditOffers();
        seedVipTiers();
        seedPromotions();
        seedConfigs();
        grantCustomerCredits();
    }

    private void seedUsers() {
        if (userRepository.count() > 0) {
            return;
        }
        createUser("admin@store.local", "0900000001", "Store Administrator", Role.ADMIN);
        createUser("manager@store.local", "0900000002", "Store Manager", Role.MANAGER);
        createUser("staff@store.local", "0900000003", "Store Staff", Role.STAFF);
        createUser("customer@store.local", "0901234567", "Demo Customer", Role.CUSTOMER);
        log.info("Seeded 4 demo accounts");
    }

    private void createUser(String email, String phone, String fullName, Role role) {
        User user = new User();
        user.setEmail(email);
        user.setPhone(phone);
        user.setFullName(fullName);
        user.setPhoneVerified(true);
        user.setPasswordHash(passwordEncoder.encode(DEMO_PASSWORD));
        user.setRole(role);
        user.setVipTier(VipTier.STANDARD);
        user.setActive(true);
        userRepository.save(user);
    }

    private void grantCustomerCredits() {
        userRepository.findByEmailIgnoreCase("customer@store.local").ifPresent(user -> {
            if (!user.isFreeTryOnGranted()) {
                int granted = creditService.grantFreeTryOns(user);
                if (granted > 0) {
                    log.info("Granted {} free try-ons to the demo customer", granted);
                }
            }
        });
    }

    void seedProducts() {
        long before = productRepository.count();
        // Twelve demo pieces, three per category. Each name, description, fabric specification and
        // primary colour matches the photograph in demo-media/<slug>.jpg (see SOURCES.txt).
        seedProduct("essential-cotton-tee", "Mountain Print Cotton T-Shirt", "Tops",
                "An everyday navy cotton tee with a screen-printed mountain graphic, a clean crew neck and a relaxed, true-to-size fit.",
                "100% combed cotton, 220 gsm, pre-shrunk, water-based screen print",
                350000L, 18, List.of(
                        new ColorSpec("Navy", "#1F2A44"),
                        new ColorSpec("Indigo", "#2E3A59")),
                "t-shirt");
        seedProduct("linen-long-sleeve-shirt", "Gingham Cotton Shirt", "Tops",
                "A rose gingham check shirt with a soft point collar, mother-of-pearl buttons and a gently tapered long sleeve.",
                "100% yarn-dyed cotton poplin, 140 gsm, mother-of-pearl buttons",
                420000L, 16, List.of(
                        new ColorSpec("Rose", "#C96A72"),
                        new ColorSpec("Pink", "#E7B7BC")),
                "shirt");
        seedProduct("butter-boxy-tee", "Butter Boxy Cotton T-Shirt", "Tops",
                "A butter-yellow boxy tee with dropped shoulders and a wide hem, cut from heavyweight organic jersey.",
                "100% organic cotton jersey, 240 gsm, garment-washed",
                320000L, 20, List.of(
                        new ColorSpec("Butter", "#E4CE9A"),
                        new ColorSpec("Cream", "#EDE3D2")),
                "t-shirt");
        seedProduct("straight-fit-denim-jeans", "Distressed Straight-Leg Jeans", "Bottoms",
                "Light stonewash straight jeans with hand-finished distressing at the thigh and knee, finished with a clean five-pocket shape.",
                "100% cotton, 12 oz rigid denim, stone wash, hand-distressed",
                690000L, 20, List.of(
                        new ColorSpec("Light Blue", "#8FA9C4"),
                        new ColorSpec("Stone Blue", "#6F8FAF")),
                "jeans");
        seedProduct("tailored-wool-trousers", "Relaxed Twill Chinos", "Bottoms",
                "A cream garment-dyed chino with a straight leg, five-pocket styling and a comfortable mid rise.",
                "98% cotton, 2% elastane, 9 oz brushed twill, garment-dyed",
                590000L, 14, List.of(
                        new ColorSpec("Cream", "#EDE3D2"),
                        new ColorSpec("Sand", "#C8B08A")),
                "trousers");
        seedProduct("ruched-wide-leg-trousers", "Ruched-Waist Wide-Leg Trousers", "Bottoms",
                "Fluid red wide-leg trousers with a gathered elastic waist, side pockets and a soft, drapey fall.",
                "100% viscose crepe, 165 gsm, fully breathable",
                620000L, 16, List.of(
                        new ColorSpec("Red", "#C94B45"),
                        new ColorSpec("Brick", "#A94A42")),
                "trousers");
        seedProduct("belted-trench-coat", "Belted Trench Coat", "Outerwear",
                "A modern trench in cotton gabardine with a storm flap, epaulettes and a self-tie belt at the waist.",
                "100% cotton gabardine, water-repellent finish, full lining",
                1290000L, 10, List.of(
                        new ColorSpec("Sand", "#C8B08A"),
                        new ColorSpec("Beige", "#D8C3A5")),
                "trench");
        seedProduct("tailored-blazer", "Tailored Single-Breasted Blazer", "Outerwear",
                "A soft-shouldered beige blazer in a textured linen-cotton weave with a clean centre back seam and a relaxed drape.",
                "55% linen, 45% cotton, half-lined, natural shoulder",
                1190000L, 12, List.of(
                        new ColorSpec("Beige", "#D8C3A5"),
                        new ColorSpec("Sand", "#C8B08A")),
                "jacket");
        seedProduct("grey-wool-coat", "Grey Wool Overshirt Coat", "Outerwear",
                "A brushed grey wool overshirt with a relaxed shirt collar, horn buttons and two patch pockets.",
                "70% wool, 30% recycled polyamide, brushed melton, unlined",
                1490000L, 10, List.of(
                        new ColorSpec("Grey", "#9A9A9A"),
                        new ColorSpec("Charcoal", "#3A3A3A")),
                "jacket");
        seedProduct("pleated-midi-dress", "Floral Tiered Midi Dress", "Dresses",
                "A blue floral-print midi with a shirred bodice, puff sleeves and a softly tiered skirt.",
                "100% cotton voile, 130 gsm, lined bodice",
                750000L, 15, List.of(
                        new ColorSpec("Blue", "#5B9BD5"),
                        new ColorSpec("Cornflower", "#7FA8D9")),
                "dress");
        seedProduct("a-line-shift-dress", "Houndstooth Shift Dress", "Dresses",
                "A brown houndstooth check midi shift with puff sleeves, a round neck and a clean A-line skirt.",
                "68% polyester, 30% viscose, 2% elastane, fully lined",
                820000L, 17, List.of(
                        new ColorSpec("Brown", "#8A7466"),
                        new ColorSpec("Tan", "#B49A7E")),
                "shift");
        seedProduct("tulle-tiered-midi-dress", "Tulle Tiered Midi Dress", "Dresses",
                "An emerald tulle midi with a V-neck, gathered waist and tiered, softly voluminous skirt.",
                "100% recycled nylon tulle, layered, satin lining",
                890000L, 14, List.of(
                        new ColorSpec("Green", "#1F6F4A"),
                        new ColorSpec("Emerald", "#2E8B57")),
                "dress");
        long created = productRepository.count() - before;
        if (created > 0) {
            log.info("Seeded {} products with size and colour variants", created);
        }
    }

    private void seedProduct(String slug, String name, String category, String description,
                             String fabric, long priceVnd, int stockPerVariant,
                             List<ColorSpec> colors, String chartType) {
        Optional<Product> existing = productRepository.findBySlug(slug);
        if (existing.isPresent()) {
            refreshSeedImages(existing.get(), slug);
            return;
        }
        SeedImages images = resolveSeedImages(slug, name, category, priceVnd, colors.getFirst().hex());
        Product product = new Product();
        product.setSlug(slug);
        product.setName(name);
        product.setCategory(category);
        product.setDescription(description);
        product.setFabricSpecs(fabric);
        product.setSizeChartJson(sizeChart(chartType));
        product.setBasePriceVnd(priceVnd);
        product.setStatus(ProductStatus.ACTIVE);
        product.setThumbnailKey(images.thumbnail().storageKey());
        product.setGarmentTryOnKey(images.garment().storageKey());
        uploadSeedImages(slug, images);
        productRepository.save(product);

        String prefix = slug.replace("-", "").toUpperCase();
        if (prefix.length() > 10) {
            prefix = prefix.substring(0, 10);
        }
        List<String> sizes = List.of("S", "M", "L", "XL");
        int index = 0;
        for (ColorSpec color : colors) {
            String colorCode = color.name().replaceAll("[^A-Za-z]", "").toUpperCase();
            colorCode = (colorCode + "XXX").substring(0, 3);
            for (String size : sizes) {
                ProductVariant variant = new ProductVariant();
                variant.setProduct(product);
                variant.setSku(prefix + "-" + colorCode + "-" + size);
                variant.setSize(size);
                variant.setColor(color.name());
                variant.setColorHex(color.hex());
                variant.setPriceOverrideVnd(null);
                variant.setStockQty(index == 0 ? Math.min(4, stockPerVariant) : stockPerVariant);
                variant.setReservedQty(0);
                variant.setActive(true);
                product.getVariants().add(variant);
                index++;
            }
        }
        productRepository.save(product);
        for (ProductVariant variant : product.getVariants()) {
            StockMovement movement = new StockMovement();
            movement.setVariant(variant);
            movement.setMovementType(StockMovementType.INTAKE);
            movement.setQuantityDelta(variant.getStockQty());
            movement.setReferenceCode("SEED");
            movement.setNote("Initial warehouse stock");
            movementRepository.save(movement);
        }
    }

    /**
     * Resolves seeded product images from {@code app.seed.media-dir} when it is configured, and
     * falls back to the studio placeholders for any image that is not available. An unset media
     * directory preserves the original placeholder-only behaviour exactly.
     */
    private SeedImages resolveSeedImages(String slug, String name, String category,
                                         long priceVnd, String colorHex) {
        SeedImages media = resolveRealMediaImages(slug);
        SeedImage thumbnail = media == null ? null : media.thumbnail();
        SeedImage garment = media == null ? null : media.garment();
        if (thumbnail == null && garment == null) {
            return placeholderImages(slug, name, category, priceVnd, colorHex);
        }
        if (thumbnail == null) {
            thumbnail = placeholderImage(slug, name, category, priceVnd, colorHex, true);
        }
        if (garment == null) {
            garment = placeholderImage(slug, name, category, priceVnd, colorHex, false);
        }
        return new SeedImages(thumbnail, garment);
    }

    private SeedImages placeholderImages(String slug, String name, String category,
                                         long priceVnd, String colorHex) {
        return new SeedImages(
                placeholderImage(slug, name, category, priceVnd, colorHex, true),
                placeholderImage(slug, name, category, priceVnd, colorHex, false));
    }

    private SeedImage placeholderImage(String slug, String name, String category,
                                       long priceVnd, String colorHex, boolean thumbnail) {
        String key = "public/products/" + slug + (thumbnail ? "/main.png" : "/tryon.png");
        byte[] bytes = thumbnail
                ? placeholderImageFactory.lookbook(name, category, priceVnd, colorHex, "LOOKBOOK")
                : placeholderImageFactory.garment(name, category, priceVnd, colorHex);
        return new SeedImage(key, bytes, "image/png");
    }

    /**
     * Returns the real demo media for a slug, preferring {@code {slug}/main.*} and
     * {@code {slug}/tryon.*}. A single {@code {slug}.*} file is reused for both image slots so the
     * storefront card, PDP hero, and try-on garment stay visually consistent. Returns null when the
     * directory is unset or contains no usable JPEG/PNG file for the slug.
     */
    private SeedImages resolveRealMediaImages(String slug) {
        String mediaDir = mediaDirectory();
        if (mediaDir == null) {
            return null;
        }
        Path base = Path.of(mediaDir);
        if (!Files.isDirectory(base)) {
            return null;
        }
        SeedImage main = findImage(base.resolve(slug), slug, "main");
        SeedImage tryOn = findImage(base.resolve(slug), slug, "tryon");
        SeedImage single = findSingleImage(base, slug);
        if (main == null) {
            main = single;
        }
        if (tryOn == null && single != null) {
            tryOn = new SeedImage(
                    single.storageKey().replace("/main.", "/tryon."),
                    single.bytes(),
                    single.contentType());
        }
        if (main == null && tryOn == null) {
            return null;
        }
        return new SeedImages(main, tryOn);
    }

    private SeedImage findImage(Path directory, String slug, String stem) {
        if (!Files.isDirectory(directory)) {
            return null;
        }
        for (String extension : MEDIA_EXTENSIONS) {
            Path candidate = directory.resolve(stem + "." + extension);
            if (Files.isRegularFile(candidate)) {
                return readImage(candidate, "public/products/" + slug + "/" + stem + "." + extension);
            }
        }
        return null;
    }

    private SeedImage findSingleImage(Path base, String slug) {
        for (String extension : MEDIA_EXTENSIONS) {
            Path candidate = base.resolve(slug + "." + extension);
            if (Files.isRegularFile(candidate)) {
                return readImage(candidate, "public/products/" + slug + "/main." + extension);
            }
        }
        return null;
    }

    private SeedImage readImage(Path file, String storageKey) {
        try {
            byte[] bytes = Files.readAllBytes(file);
            return new SeedImage(storageKey, bytes, contentTypeFor(storageKey));
        } catch (IOException ex) {
            log.warn("Could not read demo media {}: {}", file, ex.getMessage());
            return null;
        }
    }

    private String contentTypeFor(String storageKey) {
        return storageKey.toLowerCase(Locale.ROOT).endsWith(".png") ? "image/png" : "image/jpeg";
    }

    /**
     * When real demo media appears for an already-seeded slug, replace only the keys this seeder
     * still owns ({@code public/products/{slug}/...}). Custom admin-uploaded keys are untouched, and
     * no database wipe is needed to switch from placeholders to demo photos.
     */
    private void refreshSeedImages(Product product, String slug) {
        if (mediaDirectory() == null) {
            return;
        }
        SeedImages media = resolveRealMediaImages(slug);
        if (media == null) {
            return;
        }
        if (isCustomSeedKey(product.getThumbnailKey(), slug)
                || isCustomSeedKey(product.getGarmentTryOnKey(), slug)) {
            return;
        }
        boolean changed = false;
        if (media.thumbnail() != null && uploadSeedImage(media.thumbnail(), slug)) {
            product.setThumbnailKey(media.thumbnail().storageKey());
            changed = true;
        }
        if (media.garment() != null && uploadSeedImage(media.garment(), slug)) {
            product.setGarmentTryOnKey(media.garment().storageKey());
            changed = true;
        }
        if (changed) {
            productRepository.save(product);
            log.info("Refreshed demo media for seeded product {}", slug);
        }
    }

    private boolean isCustomSeedKey(String key, String slug) {
        return key == null || !key.startsWith("public/products/" + slug + "/");
    }

    private String mediaDirectory() {
        String value = environment.getProperty("app.seed.media-dir", "");
        return value.isBlank() ? null : value.trim();
    }

    private void uploadSeedImages(String slug, SeedImages images) {
        uploadSeedImage(images.thumbnail(), slug);
        uploadSeedImage(images.garment(), slug);
    }

    private boolean uploadSeedImage(SeedImage image, String slug) {
        try {
            storageAdapter.putObject(image.storageKey(), image.bytes(), image.contentType());
            return true;
        } catch (RuntimeException ex) {
            log.warn("Could not upload seed image for {}: {}", slug, ex.getMessage());
            return false;
        }
    }

    private void seedCreditOffers() {
        if (offerRepository.count() > 0) {
            return;
        }
        createOffer("PACK_20", "20 Try-On Pack", CreditOfferType.PACK, 20, 20000L, 180);
        createOffer("PACK_60", "60 Try-On Pack", CreditOfferType.PACK, 60, 50000L, 180);
        createOffer("MONTHLY_150", "Monthly 150", CreditOfferType.SUBSCRIPTION, 150, 99000L, 30);
        log.info("Seeded 3 credit offers");
    }

    private void createOffer(String code, String name, CreditOfferType type, int credits, long price, int validity) {
        CreditOffer offer = new CreditOffer();
        offer.setCode(code);
        offer.setName(name);
        offer.setOfferType(type);
        offer.setCredits(credits);
        offer.setPriceVnd(price);
        offer.setValidityDays(validity);
        offer.setActive(true);
        offerRepository.save(offer);
    }

    private void seedVipTiers() {
        if (tierRepository.count() > 0) {
            return;
        }
        createTier(VipTier.STANDARD, 0, 0);
        createTier(VipTier.SILVER, 2_000_000, 3);
        createTier(VipTier.GOLD, 5_000_000, 5);
        createTier(VipTier.DIAMOND, 10_000_000, 8);
        log.info("Seeded VIP tier configuration");
    }

    private void createTier(VipTier tier, long minSpend, int discount) {
        VipTierConfig config = new VipTierConfig();
        config.setTier(tier);
        config.setMinSpendVnd(minSpend);
        config.setDiscountPercent(discount);
        tierRepository.save(config);
    }

    private void seedPromotions() {
        if (promotionRepository.count() > 0) {
            return;
        }
        Promotion promotion = new Promotion();
        promotion.setCode("WELCOME10");
        promotion.setName("Welcome 10%");
        promotion.setDiscountPercent(10);
        promotion.setStartsAt(Instant.now().minus(1, ChronoUnit.DAYS));
        promotion.setEndsAt(Instant.now().plus(30, ChronoUnit.DAYS));
        promotion.setStatus(PromotionStatus.ACTIVE);
        promotionRepository.save(promotion);
        log.info("Seeded active promotion WELCOME10");
    }

    private void seedConfigs() {
        seedConfig("operating_hours_start", "09:00", "Daily opening time for stock holds and reservations");
        seedConfig("operating_hours_end", "21:00", "Daily closing time for stock holds and reservations");
        seedConfig("reservation_hold_minutes", "120", "Operating minutes a NEW order holds stock");
        seedConfig("ai_timeout_seconds", "90", "Maximum wait for an AI try-on provider response");
        seedConfig("ai_monthly_spend_cap_vnd", "5000000", "Monthly AI cost guardrail in VND");
        seedConfig("return_window_days", "7", "Return intake window after order completion");
    }

    private void seedConfig(String key, String value, String description) {
        if (configRepository.existsById(key)) {
            return;
        }
        SystemConfig config = new SystemConfig();
        config.setConfigKey(key);
        config.setConfigValue(value);
        config.setDescription(description);
        config.setUpdatedAt(Instant.now());
        configRepository.save(config);
    }

    private String sizeChart(String type) {
        String rows = switch (type) {
            case "jeans" -> "[{\"size\":\"S\",\"waist\":76,\"hip\":96,\"length\":101},"
                    + "{\"size\":\"M\",\"waist\":81,\"hip\":101,\"length\":103},"
                    + "{\"size\":\"L\",\"waist\":86,\"hip\":106,\"length\":105},"
                    + "{\"size\":\"XL\",\"waist\":91,\"hip\":111,\"length\":107}]";
            case "trousers" -> "[{\"size\":\"S\",\"waist\":74,\"hip\":98,\"length\":100},"
                    + "{\"size\":\"M\",\"waist\":79,\"hip\":103,\"length\":102},"
                    + "{\"size\":\"L\",\"waist\":84,\"hip\":108,\"length\":104},"
                    + "{\"size\":\"XL\",\"waist\":89,\"hip\":113,\"length\":106}]";
            case "dress", "shift" -> "[{\"size\":\"S\",\"bust\":84,\"waist\":68,\"length\":112},"
                    + "{\"size\":\"M\",\"bust\":89,\"waist\":73,\"length\":114},"
                    + "{\"size\":\"L\",\"bust\":94,\"waist\":78,\"length\":116},"
                    + "{\"size\":\"XL\",\"bust\":99,\"waist\":83,\"length\":118}]";
            case "jacket", "trench" -> "[{\"size\":\"S\",\"chest\":96,\"shoulder\":44,\"length\":70},"
                    + "{\"size\":\"M\",\"chest\":101,\"shoulder\":45.5,\"length\":72},"
                    + "{\"size\":\"L\",\"chest\":106,\"shoulder\":47,\"length\":74},"
                    + "{\"size\":\"XL\",\"chest\":111,\"shoulder\":48.5,\"length\":76}]";
            default -> "[{\"size\":\"S\",\"chest\":94,\"shoulder\":42,\"length\":68},"
                    + "{\"size\":\"M\",\"chest\":99,\"shoulder\":43.5,\"length\":70},"
                    + "{\"size\":\"L\",\"chest\":104,\"shoulder\":45,\"length\":72},"
                    + "{\"size\":\"XL\",\"chest\":109,\"shoulder\":46.5,\"length\":74}]";
        };
        return "{\"unit\":\"cm\",\"rows\":" + rows + "}";
    }

    private record ColorSpec(String name, String hex) {
    }

    private record SeedImage(String storageKey, byte[] bytes, String contentType) {
    }

    private record SeedImages(SeedImage thumbnail, SeedImage garment) {
    }
}
