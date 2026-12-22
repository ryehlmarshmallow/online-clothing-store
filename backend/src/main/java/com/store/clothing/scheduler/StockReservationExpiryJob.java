package com.store.clothing.scheduler;

import com.store.clothing.service.OrderService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.scheduling.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class StockReservationExpiryJob {

    private final OrderService orderService;

    @Scheduled(fixedDelay = 60000)
    public void expireOverdueReservations() {
        int expired = orderService.expireOverdueReservations();
        if (expired > 0) {
            log.info("Expired {} overdue stock reservations", expired);
        }
    }
}
