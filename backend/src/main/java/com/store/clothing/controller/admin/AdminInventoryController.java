package com.store.clothing.controller.admin;

import com.store.clothing.common.PageResponse;
import com.store.clothing.dto.request.StockAdjustmentRequest;
import com.store.clothing.dto.request.StockIntakeRequest;
import com.store.clothing.dto.response.ApprovalResponse;
import com.store.clothing.dto.response.StockMovementResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.InventoryService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/inventory")
@PreAuthorize("hasAnyRole('STAFF','MANAGER','ADMIN')")
@RequiredArgsConstructor
public class AdminInventoryController {

    private final InventoryService inventoryService;

    @PostMapping("/intake")
    public ResponseEntity<StockMovementResponse> intake(@Valid @RequestBody StockIntakeRequest request,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(inventoryService.intake(request, principal.id()));
    }

    @PostMapping("/adjustments")
    public ResponseEntity<ApprovalResponse> adjust(@Valid @RequestBody StockAdjustmentRequest request,
                                                   @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(inventoryService.requestAdjustment(request, principal.id()));
    }

    @GetMapping("/movements")
    public ResponseEntity<PageResponse<StockMovementResponse>> movements(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size,
            @RequestParam(required = false) UUID variantId) {
        return ResponseEntity.ok(inventoryService.movements(page, size, variantId));
    }
}
