package com.store.clothing.controller.admin;

import com.store.clothing.common.PageResponse;
import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.dto.request.ShipOrderRequest;
import com.store.clothing.dto.response.OrderResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.OrderService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/orders")
@PreAuthorize("hasAnyRole('STAFF','MANAGER','ADMIN')")
@RequiredArgsConstructor
public class AdminOrderController {

    private final OrderService orderService;

    @GetMapping
    public ResponseEntity<PageResponse<OrderResponse>> list(
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(orderService.adminList(status, q, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderResponse> get(@PathVariable UUID id) {
        return ResponseEntity.ok(orderService.adminGet(id));
    }

    @PatchMapping("/{id}/confirm")
    public ResponseEntity<OrderResponse> confirm(@PathVariable UUID id) {
        return ResponseEntity.ok(orderService.confirm(id));
    }

    @PatchMapping("/{id}/prepare")
    public ResponseEntity<OrderResponse> prepare(@PathVariable UUID id) {
        return ResponseEntity.ok(orderService.prepare(id));
    }

    @PatchMapping("/{id}/ship")
    public ResponseEntity<OrderResponse> ship(@PathVariable UUID id,
                                              @Valid @RequestBody ShipOrderRequest request) {
        return ResponseEntity.ok(orderService.ship(id, request));
    }

    @PatchMapping("/{id}/complete")
    public ResponseEntity<OrderResponse> complete(@PathVariable UUID id) {
        return ResponseEntity.ok(orderService.complete(id));
    }

    @PatchMapping("/{id}/cancel")
    public ResponseEntity<OrderResponse> cancel(@PathVariable UUID id,
                                                @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(orderService.cancelByStaff(id, principal.id()));
    }
}
