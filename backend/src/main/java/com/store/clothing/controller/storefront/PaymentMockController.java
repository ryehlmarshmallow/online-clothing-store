package com.store.clothing.controller.storefront;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.config.PaymentProperties;
import com.store.clothing.dto.response.MockPaymentInfoResponse;
import com.store.clothing.service.PaymentService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/payments/mock")
@RequiredArgsConstructor
public class PaymentMockController {

    private final PaymentService paymentService;
    private final PaymentProperties paymentProperties;

    @GetMapping("/{transactionId}")
    public ResponseEntity<MockPaymentInfoResponse> info(@PathVariable UUID transactionId) {
        if (!"mock".equalsIgnoreCase(paymentProperties.provider())) {
            throw new BadRequestException("MOCK_PAYMENT_DISABLED", "Mock payment sandbox is not enabled");
        }
        return ResponseEntity.ok(paymentService.mockInfo(transactionId));
    }
}
