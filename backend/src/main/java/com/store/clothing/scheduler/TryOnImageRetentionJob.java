package com.store.clothing.scheduler;

import com.store.clothing.service.TryOnService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.scheduling.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class TryOnImageRetentionJob {

    private final TryOnService tryOnService;

    @Scheduled(fixedDelay = 3600000)
    public void purgeExpiredImages() {
        int inputs = tryOnService.purgeExpiredInputs();
        int outputs = tryOnService.purgeExpiredOutputs();
        int stale = tryOnService.reconcileStaleProcessingSessions();
        if (inputs + outputs + stale > 0) {
            log.info("Purged {} expired try-on inputs, {} expired outputs, and closed {} stale sessions",
                    inputs, outputs, stale);
        }
    }
}
