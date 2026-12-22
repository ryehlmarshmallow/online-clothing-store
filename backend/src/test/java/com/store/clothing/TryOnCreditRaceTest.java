package com.store.clothing;

import com.store.clothing.domain.entity.CreditLedgerEntry;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.LedgerEntryType;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.repository.CreditLedgerRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.service.CreditService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class TryOnCreditRaceTest extends AbstractIntegrationTest {

    private static final int THREADS = 2;

    @Autowired
    private CreditService creditService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CreditLedgerRepository ledgerRepository;

    @Test
    void twoConcurrentConsumptionsSpendTheSingleCreditOnlyOnce() throws Exception {
        User user = createUser();
        creditService.grantFreeTryOns(user);
        creditService.consumeTryOn(user.getId(), UUID.randomUUID());
        creditService.consumeTryOn(user.getId(), UUID.randomUUID());
        assertThat(creditService.balance(user.getId())).isEqualTo(1);

        UUID sessionA = UUID.randomUUID();
        UUID sessionB = UUID.randomUUID();
        CountDownLatch ready = new CountDownLatch(THREADS);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(THREADS);
        AtomicInteger charged = new AtomicInteger();
        List<Throwable> failures = Collections.synchronizedList(new ArrayList<>());
        ExecutorService executor = Executors.newFixedThreadPool(THREADS);

        for (UUID sessionId : List.of(sessionA, sessionB)) {
            executor.submit(() -> {
                ready.countDown();
                try {
                    start.await(10, TimeUnit.SECONDS);
                    CreditLedgerEntry entry = creditService.consumeTryOn(user.getId(), sessionId);
                    if (entry != null) {
                        charged.incrementAndGet();
                    }
                } catch (Throwable ex) {
                    failures.add(ex);
                } finally {
                    done.countDown();
                }
            });
        }

        assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        assertThat(done.await(30, TimeUnit.SECONDS)).isTrue();
        executor.shutdownNow();

        assertThat(failures).isEmpty();
        assertThat(charged.get()).isEqualTo(1);
        assertThat(creditService.balance(user.getId())).isZero();
        assertThat(consumeEntries(user.getId())).isEqualTo(3);
    }

    private long consumeEntries(UUID userId) {
        return ledgerRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(entry -> entry.getEntryType() == LedgerEntryType.CONSUME_TRYON)
                .count();
    }

    private User createUser() {
        User user = new User();
        user.setEmail("tryon-race-" + UUID.randomUUID() + "@store.local");
        user.setPhone("092" + String.format("%07d",
                Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 10_000_000));
        user.setFullName("Try On Race Tester");
        user.setPasswordHash("not-used-in-test");
        user.setRole(Role.CUSTOMER);
        user.setVipTier(VipTier.STANDARD);
        user.setPhoneVerified(true);
        user.setActive(true);
        return userRepository.saveAndFlush(user);
    }
}
