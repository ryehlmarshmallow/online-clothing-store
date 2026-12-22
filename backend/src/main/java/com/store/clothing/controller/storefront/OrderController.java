package com.store.clothing.controller.storefront;

import com.store.clothing.dto.request.CheckoutRequest;
import com.store.clothing.dto.request.ReturnCreateRequest;
import com.store.clothing.dto.response.CheckoutResponse;
import com.store.clothing.dto.response.OrderResponse;
import com.store.clothing.dto.response.PublicOrderResponse;
import com.store.clothing.dto.response.ReturnResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.OrderService;
import com.store.clothing.service.ReturnService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;
    private final ReturnService returnService;

    @PostMapping("/checkout")
    public ResponseEntity<CheckoutResponse> checkout(@Valid @RequestBody CheckoutRequest request,
                                                     @AuthenticationPrincipal UserPrincipal principal) {
        UUID customerId = principal == null ? null : principal.id();
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.checkout(request, customerId));
    }

    @GetMapping("/track")
    public ResponseEntity<PublicOrderResponse> track(@RequestParam String orderCode,
                                                     @RequestParam String phone) {
        return ResponseEntity.ok(orderService.track(orderCode.trim(), phone.trim()));
    }

    @GetMapping("/my")
    public ResponseEntity<List<OrderResponse>> myOrders(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(orderService.customerOrders(principal.id()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderResponse> myOrder(@PathVariable UUID id,
                                                 @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(orderService.getForCustomer(id, principal.id()));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<OrderResponse> cancel(@PathVariable UUID id,
                                                @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(orderService.cancelByCustomer(id, principal.id()));
    }

    @PostMapping("/{id}/returns")
    public ResponseEntity<ReturnResponse> createReturn(@PathVariable UUID id,
                                                       @Valid @RequestBody ReturnCreateRequest request,
                                                       @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(returnService.create(principal.id(), id, request));
    }

    @GetMapping("/{id}/returns")
    public ResponseEntity<List<ReturnResponse>> returns(@PathVariable UUID id,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(returnService.customerList(principal.id(), id));
    }
}
