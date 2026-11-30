package com.store.clothing;

import com.store.clothing.domain.entity.ConsentRecord;
import com.store.clothing.domain.entity.Product;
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
import com.store.clothing.repository.UserRepository;
import com.store.clothing.service.CreditService;
import com.store.clothing.service.TryOnService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockMultipartFile;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class TryOnUnreadableImageTest extends AbstractIntegrationTest {

    @Autowired
    private TryOnService tryOnService;

    @Autowired
    private CreditService creditService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ConsentRecordRepository consentRepository;

    @Autowired
    private CreditLedgerRepository ledgerRepository;

    @Test
    void corruptPortraitFailsWithoutChargingACredit() {
        User user = createUser();
        creditService.grantFreeTryOns(user);

        ConsentRecord consent = new ConsentRecord();
        consent.setUserId(user.getId());
        consent.setPolicyVersion("v1.0");
        consent.setPurpose("VIRTUAL_TRY_ON");
        consent.setConsentedAt(Instant.now());
        consentRepository.saveAndFlush(consent);

        Product product = new Product();
        product.setSlug("unreadable-portrait-" + UUID.randomUUID());
        product.setName("Unreadable Portrait Dress");
        product.setCategory("Dresses");
        product.setDescription("Test");
        product.setFabricSpecs("Test");
        product.setBasePriceVnd(400_000);
        product.setStatus(ProductStatus.ACTIVE);
        product = productRepository.saveAndFlush(product);

        int startingBalance = creditService.balance(user.getId());
        assertThat(startingBalance).isEqualTo(3);

        TryOnResponse response = tryOnService.generate(user.getId(), product.getId(),
                new MockMultipartFile("file", "corrupt.png", "image/png", "not-an-image".getBytes()));

        assertThat(response.status()).isEqualTo(TryOnStatus.FAILED);
        assertThat(response.errorMessage()).contains("could not be read as an image");
        assertThat(creditService.balance(user.getId())).isEqualTo(3);
        assertThat(consumeEntries(user.getId())).isZero();
    }

    private long consumeEntries(UUID userId) {
        return ledgerRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(entry -> entry.getEntryType() == LedgerEntryType.CONSUME_TRYON)
                .count();
    }

    private User createUser() {
        User user = new User();
        user.setEmail("tryon-unreadable-" + UUID.randomUUID() + "@store.local");
        user.setPhone("093" + String.format("%07d",
                Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 10_000_000));
        user.setFullName("Unreadable Portrait Tester");
        user.setPasswordHash("not-used-in-test");
        user.setRole(Role.CUSTOMER);
        user.setVipTier(VipTier.STANDARD);
        user.setPhoneVerified(true);
        user.setActive(true);
        return userRepository.saveAndFlush(user);
    }
}
