package com.store.clothing;

import com.store.clothing.adapter.storage.StorageAdapter;
import com.store.clothing.common.PlaceholderImageFactory;
import com.store.clothing.domain.entity.ConsentRecord;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.TryOnSession;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.LedgerEntryType;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.TryOnStatus;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.dto.response.TryOnResponse;
import com.store.clothing.repository.ConsentRecordRepository;
import com.store.clothing.repository.CreditLedgerRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.TryOnSessionRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.service.CreditService;
import com.store.clothing.service.TryOnService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockMultipartFile;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class TryOnCreditReversalTest extends AbstractIntegrationTest {

    @Autowired
    private TryOnService tryOnService;

    @Autowired
    private CreditService creditService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private ConsentRecordRepository consentRepository;

    @Autowired
    private TryOnSessionRepository sessionRepository;

    @Autowired
    private CreditLedgerRepository ledgerRepository;

    @Autowired
    private StorageAdapter storageAdapter;

    @Test
    void providerFailureAndTimeoutNeverDeductCredits() {
        User user = new User();
        user.setEmail("tryon-" + UUID.randomUUID() + "@store.local");
        user.setPhone("090" + String.format("%07d", Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 10_000_000));
        user.setFullName("Try On Tester");
        user.setPasswordHash("not-used-in-test");
        user.setRole(Role.CUSTOMER);
        user.setVipTier(VipTier.STANDARD);
        user.setPhoneVerified(true);
        user.setActive(true);
        user = userRepository.saveAndFlush(user);
        creditService.grantFreeTryOns(user);

        ConsentRecord consent = new ConsentRecord();
        consent.setUserId(user.getId());
        consent.setPolicyVersion("v1.0");
        consent.setPurpose("VIRTUAL_TRY_ON");
        consent.setConsentedAt(Instant.now());
        consentRepository.saveAndFlush(consent);

        Product product = new Product();
        product.setSlug("tryon-test-" + UUID.randomUUID());
        product.setName("Try-On Test Dress");
        product.setCategory("Dresses");
        product.setDescription("Test");
        product.setFabricSpecs("Test");
        product.setBasePriceVnd(400_000);
        product.setStatus(ProductStatus.ACTIVE);
        String garmentKey = "test/garment-" + UUID.randomUUID() + ".png";
        byte[] garment = PlaceholderImageFactory.withDefaults().garment("Try-On Test Dress", "Dresses", 400_000, "#6E1F2A");
        storageAdapter.putObject(garmentKey, garment, "image/png");
        product.setGarmentTryOnKey(garmentKey);
        product = productRepository.saveAndFlush(product);

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("TRY-" + UUID.randomUUID().toString().substring(0, 10));
        variant.setSize("M");
        variant.setColor("Burgundy");
        variant.setColorHex("#6E1F2A");
        variant.setStockQty(5);
        variant.setReservedQty(0);
        variant.setActive(true);
        variantRepository.saveAndFlush(variant);

        byte[] portraitBytes = PlaceholderImageFactory.withDefaults().lookbook(
                "Portrait Source", "Tops", 0, "#D8C3A5", "PORTRAIT");
        int startingBalance = creditService.balance(user.getId());
        assertThat(startingBalance).isEqualTo(3);

        TryOnResponse failed = tryOnService.generate(user.getId(), product.getId(),
                new MockMultipartFile("file", "fail.png", "image/png", portraitBytes));
        assertThat(failed.status()).isEqualTo(TryOnStatus.FAILED);
        assertThat(creditService.balance(user.getId())).isEqualTo(startingBalance);
        assertThat(consumeEntries(user.getId())).isZero();

        TryOnResponse timedOut = tryOnService.generate(user.getId(), product.getId(),
                new MockMultipartFile("file", "timeout.png", "image/png", portraitBytes));
        assertThat(timedOut.status()).isEqualTo(TryOnStatus.TIMEOUT);
        assertThat(creditService.balance(user.getId())).isEqualTo(startingBalance);
        assertThat(consumeEntries(user.getId())).isZero();

        TryOnResponse succeeded = tryOnService.generate(user.getId(), product.getId(),
                new MockMultipartFile("file", "portrait.png", "image/png", portraitBytes));
        assertThat(succeeded.status()).isEqualTo(TryOnStatus.SUCCEEDED);
        assertThat(creditService.balance(user.getId())).isEqualTo(startingBalance - 1);
        assertThat(consumeEntries(user.getId())).isEqualTo(1);

        TryOnSession stored = sessionRepository.findById(succeeded.id()).orElseThrow();
        assertThat(stored.getOutputStorageKey()).isNotBlank();
        assertThat(storageAdapter.exists(stored.getOutputStorageKey())).isTrue();
        assertThat(stored.getCreditLedgerId()).isNotNull();
    }

    private long consumeEntries(UUID userId) {
        return ledgerRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(entry -> entry.getEntryType() == LedgerEntryType.CONSUME_TRYON)
                .count();
    }
}
