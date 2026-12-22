package com.store.clothing.controller.webhook;

import com.store.clothing.dto.request.MockPaymentRequest;
import com.store.clothing.dto.response.MockPaymentResultResponse;
import com.store.clothing.service.PaymentService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/webhooks/payment")
@RequiredArgsConstructor
public class PaymentWebhookController {

    private final PaymentService paymentService;

    @PostMapping("/mock-confirm")
    public ResponseEntity<MockPaymentResultResponse> mockConfirm(@Valid @RequestBody MockPaymentRequest request) {
        return ResponseEntity.ok(paymentService.handleMockCallback(request));
    }

    @GetMapping("/vnpay")
    public ResponseEntity<MockPaymentResultResponse> vnpayGet(@RequestParam Map<String, String> parameters) {
        return ResponseEntity.ok(paymentService.handleVnPayCallback(parameters));
    }

    @PostMapping("/vnpay")
    public ResponseEntity<MockPaymentResultResponse> vnpayPost(@RequestParam Map<String, String> parameters) {
        return ResponseEntity.ok(paymentService.handleVnPayCallback(parameters));
    }
}
