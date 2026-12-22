package com.store.clothing;

import com.store.clothing.domain.entity.CreditLedgerEntry;
import com.store.clothing.domain.entity.CreditOffer;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.CreditOfferType;
import com.store.clothing.domain.enums.LedgerEntryType;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.repository.CreditLedgerRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.service.CreditService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class CreditExpiryTest extends AbstractIntegrationTest {

    @Autowired
    private CreditService creditService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CreditLedgerRepository ledgerRepository;

    @Test
    void expiredPackAndTheConsumptionsItFundedExpireTogether() {
        User user = createUser();
        CreditOffer pack = CreditOffer.builder()
                .code("PACK_20")
                .name("20 Try-On Pack")
                .offerType(CreditOfferType.PACK)
                .credits(20)
                .priceVnd(200_000)
                .validityDays(1)
                .active(true)
                .build();

        creditService.grantPurchasedCredits(user.getId(), pack, UUID.randomUUID());
        creditService.consumeTryOn(user.getId(), UUID.randomUUID());

        List<CreditLedgerEntry> entries = ledgerRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        CreditLedgerEntry grant = entries.stream()
                .filter(entry -> entry.getEntryType() == LedgerEntryType.PURCHASE_PACK)
                .findFirst().orElseThrow();
        CreditLedgerEntry consume = entries.stream()
                .filter(entry -> entry.getEntryType() == LedgerEntryType.CONSUME_TRYON)
                .findFirst().orElseThrow();

        assertThat(consume.getExpiresAt())
                .as("the consumption must be attributed to the expiry of the pack that funded it")
                .isEqualTo(grant.getExpiresAt());
        assertThat(creditService.balance(user.getId())).isEqualTo(19);

        Instant past = Instant.now().minusSeconds(60);
        grant.setExpiresAt(past);
        consume.setExpiresAt(past);
        ledgerRepository.saveAllAndFlush(List.of(grant, consume));

        assertThat(creditService.balance(user.getId()))
                .as("the expired grant and its consumption must drop out of the active balance together")
                .isZero();

        creditService.grantPurchasedCredits(user.getId(), pack, UUID.randomUUID());
        assertThat(creditService.balance(user.getId()))
                .as("a fresh pack must not be reduced by consumptions funded by the expired pack")
                .isEqualTo(20);
    }

    private User createUser() {
        User user = new User();
        user.setEmail("credit-expiry-" + UUID.randomUUID() + "@store.local");
        user.setPhone("091" + String.format("%07d",
                Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 10_000_000));
        user.setFullName("Credit Expiry Tester");
        user.setPasswordHash("not-used-in-test");
        user.setRole(Role.CUSTOMER);
        user.setVipTier(VipTier.STANDARD);
        user.setPhoneVerified(true);
        user.setActive(true);
        return userRepository.saveAndFlush(user);
    }
}
