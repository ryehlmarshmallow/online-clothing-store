package com.store.clothing.controller.admin;

import com.store.clothing.dto.request.PromotionRequest;
import com.store.clothing.dto.request.VipTierUpdateRequest;
import com.store.clothing.dto.response.PromotionResponse;
import com.store.clothing.dto.response.VipTierResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.PromotionService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasAnyRole('STAFF','MANAGER','ADMIN')")
@RequiredArgsConstructor
public class AdminPromotionController {

    private final PromotionService promotionService;

    @GetMapping("/promotions")
    public ResponseEntity<List<PromotionResponse>> promotions() {
        return ResponseEntity.ok(promotionService.list());
    }

    @PostMapping("/promotions")
    public ResponseEntity<PromotionResponse> create(@Valid @RequestBody PromotionRequest request,
                                                    @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(promotionService.create(request, principal.role(), principal.id()));
    }

    @GetMapping("/vip-tiers")
    public ResponseEntity<List<VipTierResponse>> tiers() {
        return ResponseEntity.ok(promotionService.vipTiers());
    }

    @PutMapping("/vip-tiers")
    @PreAuthorize("hasAnyRole('MANAGER','ADMIN')")
    public ResponseEntity<List<VipTierResponse>> updateTiers(
            @Valid @RequestBody List<VipTierUpdateRequest> requests) {
        return ResponseEntity.ok(promotionService.updateVipTiers(requests));
    }
}
