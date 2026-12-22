package com.store.clothing;

import com.store.clothing.domain.entity.Promotion;
import com.store.clothing.domain.enums.PromotionStatus;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.dto.request.PromotionRequest;
import com.store.clothing.dto.response.PromotionResponse;
import com.store.clothing.repository.PromotionRepository;
import com.store.clothing.service.PromotionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class PromotionWindowTest extends AbstractIntegrationTest {

    @Autowired
    private PromotionService promotionService;

    @Autowired
    private PromotionRepository promotionRepository;

    @Test
    void activeOnlyReturnsPromotionsInsideTheirWindow() {
        Instant now = Instant.now();
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        String futureCode = "FUT-" + suffix;
        String validCode = "VAL-" + suffix;

        promotionService.create(new PromotionRequest(futureCode, "Future Promotion", 10,
                now.plusSeconds(86_400), now.plusSeconds(172_800)), Role.MANAGER, UUID.randomUUID());
        promotionService.create(new PromotionRequest(validCode, "Valid Promotion", 10,
                now.minusSeconds(3_600), now.plusSeconds(3_600)), Role.MANAGER, UUID.randomUUID());

        // Creating the second promotion deactivates the first; force both to ACTIVE so only the
        // time window can distinguish them.
        Promotion future = promotionRepository.findByCodeIgnoreCase(futureCode).orElseThrow();
        future.setStatus(PromotionStatus.ACTIVE);
        promotionRepository.saveAndFlush(future);

        List<String> codes = promotionService.active().stream()
                .map(PromotionResponse::code)
                .filter(code -> futureCode.equals(code) || validCode.equals(code))
                .toList();
        assertThat(codes).containsExactly(validCode);
    }
}
