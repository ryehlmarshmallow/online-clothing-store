package com.store.clothing;

import com.store.clothing.domain.entity.TryOnSession;
import com.store.clothing.domain.enums.TryOnStatus;
import com.store.clothing.repository.TryOnSessionRepository;
import com.store.clothing.service.TryOnService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class TryOnStaleProcessingTest extends AbstractIntegrationTest {

    @Autowired
    private TryOnService tryOnService;

    @Autowired
    private TryOnSessionRepository sessionRepository;

    @Test
    void staleProcessingSessionsAreFailedWithoutChargingCredits() {
        TryOnSession stale = processingSession(Instant.now().minusSeconds(600), 250);
        TryOnSession recent = processingSession(Instant.now(), 0);

        int reconciled = tryOnService.reconcileStaleProcessingSessions();

        assertThat(reconciled).isGreaterThanOrEqualTo(1);
        TryOnSession failed = sessionRepository.findById(stale.getId()).orElseThrow();
        assertThat(failed.getStatus()).isEqualTo(TryOnStatus.FAILED);
        assertThat(failed.getEstimatedCostVnd()).isZero();
        assertThat(failed.getErrorMessage()).contains("did not finish within the provider deadline");
        assertThat(sessionRepository.findById(recent.getId()).orElseThrow().getStatus())
                .isEqualTo(TryOnStatus.PROCESSING);
    }

    @Test
    void startupRecoveryAlsoFailsInterruptedSessions() {
        TryOnSession stale = processingSession(Instant.now().minusSeconds(900), 0);

        tryOnService.recoverInterruptedSessionsOnStartup();

        TryOnSession failed = sessionRepository.findById(stale.getId()).orElseThrow();
        assertThat(failed.getStatus()).isEqualTo(TryOnStatus.FAILED);
        assertThat(failed.getEstimatedCostVnd()).isZero();
    }

    private TryOnSession processingSession(Instant createdAt, int estimatedCostVnd) {
        TryOnSession session = new TryOnSession();
        session.setUserId(UUID.randomUUID());
        session.setConsentId(UUID.randomUUID());
        session.setStatus(TryOnStatus.PROCESSING);
        session.setEstimatedCostVnd(estimatedCostVnd);
        session.setCreatedAt(createdAt);
        return sessionRepository.saveAndFlush(session);
    }
}
