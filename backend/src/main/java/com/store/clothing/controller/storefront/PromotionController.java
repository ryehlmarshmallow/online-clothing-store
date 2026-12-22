package com.store.clothing.controller.storefront;

import com.store.clothing.dto.response.PromotionResponse;
import com.store.clothing.service.PromotionService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/promotions")
@RequiredArgsConstructor
public class PromotionController {

    private final PromotionService promotionService;

    @GetMapping("/active")
    public ResponseEntity<List<PromotionResponse>> active() {
        return ResponseEntity.ok(promotionService.active());
    }
}
