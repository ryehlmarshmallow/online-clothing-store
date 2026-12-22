package com.store.clothing.controller.storefront;

import com.store.clothing.dto.request.CreditPurchaseRequest;
import com.store.clothing.dto.response.CreditBalanceResponse;
import com.store.clothing.dto.response.CreditOfferResponse;
import com.store.clothing.dto.response.CreditPurchaseResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.CreditService;
import com.store.clothing.service.PaymentService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/credits")
@RequiredArgsConstructor
public class CreditController {

    private final CreditService creditService;
    private final PaymentService paymentService;

    @GetMapping("/offers")
    public ResponseEntity<List<CreditOfferResponse>> offers() {
        return ResponseEntity.ok(creditService.offers());
    }

    @GetMapping("/balance")
    public ResponseEntity<CreditBalanceResponse> balance(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(creditService.balanceDetails(principal.id()));
    }

    @PostMapping("/purchase")
    public ResponseEntity<CreditPurchaseResponse> purchase(@Valid @RequestBody CreditPurchaseRequest request,
                                                           @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(paymentService.purchaseCredits(principal.id(), request));
    }
}
