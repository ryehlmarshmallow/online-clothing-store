package com.store.clothing.config;

import com.store.clothing.adapter.storage.InMemoryStorageAdapter;
import com.store.clothing.adapter.storage.StorageAdapter;
import com.store.clothing.common.PlaceholderImageFactory;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.repository.CreditOfferRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.PromotionRepository;
import com.store.clothing.repository.StockMovementRepository;
import com.store.clothing.repository.SystemConfigRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.repository.VipTierConfigRepository;
import com.store.clothing.service.CreditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DataSeederMediaTest {

    private static final String TEE = "essential-cotton-tee";
    private static final String SHIRT = "linen-long-sleeve-shirt";

    private static final byte[] JPEG_MAIN = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x01, 0x02, 0x03};
    private static final byte[] JPEG_TRYON = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x04, 0x05, 0x06};
    private static final byte[] JPEG_SINGLE = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x07, 0x08, 0x09};

    @TempDir
    Path mediaDir;

    private ProductRepository productRepository;
    private StorageAdapter storageAdapter;
    private MockEnvironment environment;
    private DataSeeder seeder;

    @BeforeEach
    void setUp() {
        UserRepository userRepository = mock(UserRepository.class);
        productRepository = mock(ProductRepository.class);
        CreditOfferRepository offerRepository = mock(CreditOfferRepository.class);
        VipTierConfigRepository tierRepository = mock(VipTierConfigRepository.class);
        PromotionRepository promotionRepository = mock(PromotionRepository.class);
        SystemConfigRepository configRepository = mock(SystemConfigRepository.class);
        StockMovementRepository movementRepository = mock(StockMovementRepository.class);
        CreditService creditService = mock(CreditService.class);
        PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
        storageAdapter = new InMemoryStorageAdapter();
        environment = new MockEnvironment();
        when(productRepository.findBySlug(anyString())).thenReturn(Optional.empty());
        seeder = new DataSeeder(
                userRepository,
                productRepository,
                offerRepository,
                tierRepository,
                promotionRepository,
                configRepository,
                movementRepository,
                creditService,
                passwordEncoder,
                storageAdapter,
                PlaceholderImageFactory.withDefaults(),
                environment);
    }

    @Test
    void loadsMainAndTryOnFilesWithTheirRealExtension() throws IOException {
        write(mediaDir.resolve(TEE).resolve("main.jpg"), JPEG_MAIN);
        write(mediaDir.resolve(TEE).resolve("tryon.jpg"), JPEG_TRYON);
        environment.setProperty("app.seed.media-dir", mediaDir.toString());

        Product seeded = seedAndFind(TEE);

        assertThat(seeded.getThumbnailKey()).isEqualTo("public/products/" + TEE + "/main.jpg");
        assertThat(seeded.getGarmentTryOnKey()).isEqualTo("public/products/" + TEE + "/tryon.jpg");
        assertThat(storageAdapter.getObject(seeded.getThumbnailKey())).isEqualTo(JPEG_MAIN);
        assertThat(storageAdapter.getObject(seeded.getGarmentTryOnKey())).isEqualTo(JPEG_TRYON);

        Product placeholder = seedAndFind(SHIRT);
        assertThat(placeholder.getThumbnailKey()).isEqualTo("public/products/" + SHIRT + "/main.png");
        assertThat(placeholder.getGarmentTryOnKey()).isEqualTo("public/products/" + SHIRT + "/tryon.png");
        assertThat(storageAdapter.getObject(placeholder.getThumbnailKey()))
                .startsWith((byte) 0x89, (byte) 0x50, (byte) 0x4E, (byte) 0x47);
    }

    @Test
    void singleFileIsReusedForBothKeys() throws IOException {
        write(mediaDir.resolve(TEE + ".jpg"), JPEG_SINGLE);
        environment.setProperty("app.seed.media-dir", mediaDir.toString());

        Product seeded = seedAndFind(TEE);

        assertThat(seeded.getThumbnailKey()).isEqualTo("public/products/" + TEE + "/main.jpg");
        assertThat(seeded.getGarmentTryOnKey()).isEqualTo("public/products/" + TEE + "/tryon.jpg");
        assertThat(storageAdapter.getObject(seeded.getThumbnailKey())).isEqualTo(JPEG_SINGLE);
        assertThat(storageAdapter.getObject(seeded.getGarmentTryOnKey())).isEqualTo(JPEG_SINGLE);
    }

    @Test
    void existingSeedProductIsRefreshedWithoutWipingTheDatabase() throws IOException {
        Product existing = new Product();
        existing.setSlug(TEE);
        existing.setName("Essential Cotton T-Shirt");
        existing.setCategory("Tops");
        existing.setBasePriceVnd(250_000);
        existing.setThumbnailKey("public/products/" + TEE + "/main.png");
        existing.setGarmentTryOnKey("public/products/" + TEE + "/tryon.png");
        when(productRepository.findBySlug(TEE)).thenReturn(Optional.of(existing));
        write(mediaDir.resolve(TEE).resolve("main.jpg"), JPEG_MAIN);
        write(mediaDir.resolve(TEE).resolve("tryon.jpg"), JPEG_TRYON);
        environment.setProperty("app.seed.media-dir", mediaDir.toString());

        seeder.seedProducts();

        assertThat(existing.getThumbnailKey()).isEqualTo("public/products/" + TEE + "/main.jpg");
        assertThat(existing.getGarmentTryOnKey()).isEqualTo("public/products/" + TEE + "/tryon.jpg");
        assertThat(storageAdapter.getObject(existing.getThumbnailKey())).isEqualTo(JPEG_MAIN);
        verify(productRepository, atLeastOnce()).save(existing);
    }

    @Test
    void existingSeedProductRefreshesOnlyTheAvailableSlot() throws IOException {
        Product existing = new Product();
        existing.setSlug(TEE);
        existing.setName("Essential Cotton T-Shirt");
        existing.setCategory("Tops");
        existing.setBasePriceVnd(250_000);
        existing.setThumbnailKey("public/products/" + TEE + "/main.png");
        existing.setGarmentTryOnKey("public/products/" + TEE + "/tryon.png");
        when(productRepository.findBySlug(TEE)).thenReturn(Optional.of(existing));
        write(mediaDir.resolve(TEE).resolve("main.jpg"), JPEG_MAIN);
        environment.setProperty("app.seed.media-dir", mediaDir.toString());

        seeder.seedProducts();

        assertThat(existing.getThumbnailKey()).isEqualTo("public/products/" + TEE + "/main.jpg");
        assertThat(existing.getGarmentTryOnKey()).isEqualTo("public/products/" + TEE + "/tryon.png");
        assertThat(storageAdapter.exists("public/products/" + TEE + "/main.jpg")).isTrue();
    }

    @Test
    void customExistingKeysAreNotOverwritten() throws IOException {
        Product existing = new Product();
        existing.setSlug(TEE);
        existing.setName("Essential Cotton T-Shirt");
        existing.setCategory("Tops");
        existing.setBasePriceVnd(250_000);
        existing.setThumbnailKey("public/products/custom/main.png");
        existing.setGarmentTryOnKey("public/products/" + TEE + "/tryon.png");
        when(productRepository.findBySlug(TEE)).thenReturn(Optional.of(existing));
        write(mediaDir.resolve(TEE).resolve("main.jpg"), JPEG_MAIN);
        write(mediaDir.resolve(TEE).resolve("tryon.jpg"), JPEG_TRYON);
        environment.setProperty("app.seed.media-dir", mediaDir.toString());

        seeder.seedProducts();

        assertThat(existing.getThumbnailKey()).isEqualTo("public/products/custom/main.png");
        assertThat(existing.getGarmentTryOnKey()).isEqualTo("public/products/" + TEE + "/tryon.png");
    }

    @Test
    void portraitsDirectoryIsIgnoredByProductSeeding() throws IOException {
        write(mediaDir.resolve("_portraits").resolve("person-1.png"),
                new byte[] {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A});
        environment.setProperty("app.seed.media-dir", mediaDir.toString());

        Product seeded = seedAndFind(TEE);

        assertThat(seeded.getThumbnailKey()).isEqualTo("public/products/" + TEE + "/main.png");
        assertThat(seeded.getGarmentTryOnKey()).isEqualTo("public/products/" + TEE + "/tryon.png");
        assertThat(storageAdapter.exists("public/products/_portraits/main.jpg")).isFalse();
    }

    @Test
    void blankMediaDirectoryKeepsPlaceholderBehaviour() {
        Product seeded = seedAndFind(TEE);

        assertThat(seeded.getThumbnailKey()).isEqualTo("public/products/" + TEE + "/main.png");
        assertThat(seeded.getGarmentTryOnKey()).isEqualTo("public/products/" + TEE + "/tryon.png");
        assertThat(storageAdapter.getObject(seeded.getThumbnailKey()))
                .startsWith((byte) 0x89, (byte) 0x50, (byte) 0x4E, (byte) 0x47);
    }

    private Product seedAndFind(String slug) {
        seeder.seedProducts();
        ArgumentCaptor<Product> captor = ArgumentCaptor.forClass(Product.class);
        verify(productRepository, atLeastOnce()).save(captor.capture());
        return captor.getAllValues().stream()
                .filter(product -> slug.equals(product.getSlug()))
                .findFirst()
                .orElseThrow();
    }

    private void write(Path path, byte[] bytes) throws IOException {
        Files.createDirectories(path.getParent());
        Files.write(path, bytes);
    }
}
