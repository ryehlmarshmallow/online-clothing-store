package com.store.clothing.service;

import com.store.clothing.adapter.payment.MockPaymentAdapter;
import com.store.clothing.adapter.payment.PaymentInitCommand;
import com.store.clothing.adapter.payment.PaymentInitResult;
import com.store.clothing.adapter.payment.VnPaySandboxAdapter;
import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.config.PaymentProperties;
import com.store.clothing.domain.entity.CreditOffer;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.PaymentTransaction;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.PaymentTargetType;
import com.store.clothing.domain.enums.PaymentTxnStatus;
import com.store.clothing.dto.request.CreditPurchaseRequest;
import com.store.clothing.dto.request.MockPaymentRequest;
import com.store.clothing.dto.response.CreditOfferResponse;
import com.store.clothing.dto.response.CreditPurchaseResponse;
import com.store.clothing.dto.response.MockPaymentInfoResponse;
import com.store.clothing.dto.response.MockPaymentResultResponse;
import com.store.clothing.dto.response.PaymentInitResponse;
import com.store.clothing.repository.CreditOfferRepository;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.PaymentTransactionRepository;
import com.store.clothing.repository.UserRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private final PaymentTransactionRepository transactionRepository;
    private final OrderRepository orderRepository;
    private final CreditOfferRepository offerRepository;
    private final UserRepository userRepository;
    private final CreditService creditService;
    private final LoyaltyService loyaltyService;
    private final MockPaymentAdapter mockPaymentAdapter;
    private final VnPaySandboxAdapter vnPaySandboxAdapter;
    private final PaymentProperties properties;
    private final ObjectMapper objectMapper;
    private final EntityManager entityManager;

    private Order lockOrder(UUID orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new NotFoundException("Order not found"));
        entityManager.lock(order, LockModeType.PESSIMISTIC_WRITE);
        return order;
    }

    @Transactional
    public PaymentInitResponse initiateOrderPayment(Order order, PaymentMethod method) {
        if (method == PaymentMethod.COD) {
            return null;
        }
        String idempotencyKey = "ORDER:" + order.getOrderCode() + ":" + method.name();
        PaymentTransaction existing = transactionRepository.findByIdempotencyKey(idempotencyKey).orElse(null);
        if (existing != null) {
            return toResponse(existing, existing.getProvider());
        }
        boolean useVnPay = method == PaymentMethod.VNPAY
                && "vnpay".equalsIgnoreCase(properties.provider());
        String provider = useVnPay ? "vnpay" : (method == PaymentMethod.BANK_TRANSFER_QR ? "bank-transfer" : "mock");
        PaymentTransaction transaction = new PaymentTransaction();
        transaction.setIdempotencyKey(idempotencyKey);
        transaction.setTargetType(PaymentTargetType.ORDER);
        transaction.setTargetId(order.getId());
        transaction.setPayerUserId(order.getCustomerId());
        transaction.setProvider(provider);
        transaction.setAmountVnd(order.getTotalVnd());
        transaction.setStatus(PaymentTxnStatus.INITIATED);
        transaction = transactionRepository.save(transaction);
        PaymentInitResult init = initialize(useVnPay, transaction, order.getOrderCode());
        transaction.setGatewayTxnRef(init.gatewayTxnRef());
        transactionRepository.save(transaction);
        return new PaymentInitResponse(transaction.getId(), transaction.getIdempotencyKey(),
                transaction.getProvider(), transaction.getAmountVnd(), transaction.getStatus().name(),
                init.paymentUrl(), init.mockSimulator());
    }

    @Transactional
    public CreditPurchaseResponse purchaseCredits(UUID userId, CreditPurchaseRequest request) {
        if (request.paymentMethod() == PaymentMethod.COD) {
            throw new BadRequestException("Credit packs require an online payment method");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("User not found"));
        CreditOffer offer = offerRepository.findByCode(request.offerCode())
                .filter(CreditOffer::isActive)
                .orElseThrow(() -> new NotFoundException("Credit offer not found"));
        String idempotencyKey = "CREDIT:" + userId + ":" + offer.getCode() + ":" + UUID.randomUUID();
        boolean useVnPay = request.paymentMethod() == PaymentMethod.VNPAY
                && "vnpay".equalsIgnoreCase(properties.provider());
        PaymentTransaction transaction = new PaymentTransaction();
        transaction.setIdempotencyKey(idempotencyKey);
        transaction.setTargetType(PaymentTargetType.CREDIT_OFFER);
        transaction.setTargetId(offer.getId());
        transaction.setPayerUserId(user.getId());
        transaction.setProvider(useVnPay ? "vnpay"
                : (request.paymentMethod() == PaymentMethod.BANK_TRANSFER_QR ? "bank-transfer" : "mock"));
        transaction.setAmountVnd(offer.getPriceVnd());
        transaction.setStatus(PaymentTxnStatus.INITIATED);
        transaction = transactionRepository.save(transaction);
        PaymentInitResult init = initialize(useVnPay, transaction, offer.getCode());
        transaction.setGatewayTxnRef(init.gatewayTxnRef());
        transactionRepository.save(transaction);
        PaymentInitResponse payment = new PaymentInitResponse(transaction.getId(), transaction.getIdempotencyKey(),
                transaction.getProvider(), transaction.getAmountVnd(), transaction.getStatus().name(),
                init.paymentUrl(), init.mockSimulator());
        return new CreditPurchaseResponse(payment, CreditOfferResponse.from(offer));
    }

    private PaymentInitResult initialize(boolean useVnPay, PaymentTransaction transaction, String reference) {
        PaymentInitCommand command = new PaymentInitCommand(transaction.getId(), transaction.getIdempotencyKey(),
                transaction.getAmountVnd(), transaction.getTargetType(), reference);
        return useVnPay ? vnPaySandboxAdapter.initialize(command) : mockPaymentAdapter.initialize(command);
    }

    private PaymentInitResponse toResponse(PaymentTransaction transaction, String provider) {
        return new PaymentInitResponse(transaction.getId(), transaction.getIdempotencyKey(),
                transaction.getProvider(), transaction.getAmountVnd(), transaction.getStatus().name(),
                null, "mock".equals(provider) || "bank-transfer".equals(provider));
    }

    @Transactional
    public MockPaymentResultResponse handleMockCallback(MockPaymentRequest request) {
        String raw = request.note() == null ? "{}" : "{\"note\":\"" + request.note().replace("\"", "'") + "\"}";
        return processCallback(request.idempotencyKey(), request.success(),
                request.gatewayTxnRef(), raw, true);
    }

    @Transactional
    public MockPaymentResultResponse handleVnPayCallback(Map<String, String> parameters) {
        if (!vnPaySandboxAdapter.verifyCallback(parameters)) {
            throw new BadRequestException("INVALID_SIGNATURE", "Invalid VNPay signature");
        }
        String txnRef = parameters.get("vnp_TxnRef");
        UUID transactionId;
        try {
            transactionId = UUID.fromString(txnRef);
        } catch (RuntimeException ex) {
            throw new BadRequestException("INVALID_TRANSACTION", "Invalid VNPay transaction reference");
        }
        PaymentTransaction transaction = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new NotFoundException("Payment transaction not found"));
        String amount = parameters.get("vnp_Amount");
        if (amount != null) {
            try {
                if (Long.parseLong(amount) != transaction.getAmountVnd() * 100) {
                    throw new BadRequestException("AMOUNT_MISMATCH", "VNPay callback amount does not match the transaction");
                }
            } catch (NumberFormatException ex) {
                throw new BadRequestException("INVALID_AMOUNT", "VNPay callback amount is malformed");
            }
        }
        boolean success = "00".equals(parameters.get("vnp_ResponseCode"));
        String raw;
        try {
            raw = objectMapper.writeValueAsString(parameters);
        } catch (Exception ex) {
            raw = "{\"note\":\"callback serialization failed\"}";
        }
        return processCallback(transaction.getIdempotencyKey(), success,
                parameters.get("vnp_TransactionNo"), raw, false);
    }

    private MockPaymentResultResponse processCallback(String idempotencyKey, boolean success,
                                                      String gatewayTxnRef, String raw, boolean mockCallback) {
        PaymentTransaction transaction = transactionRepository.findByIdempotencyKeyForUpdate(idempotencyKey)
                .orElseThrow(() -> new NotFoundException("Payment transaction not found"));
        if (mockCallback && (!"mock".equalsIgnoreCase(properties.provider())
                || "vnpay".equalsIgnoreCase(transaction.getProvider()))) {
            throw new BadRequestException("MOCK_PAYMENT_DISABLED", "Mock payment callbacks are not enabled");
        }
        String targetReference = resolveTargetReference(transaction);
        if (transaction.getStatus() != PaymentTxnStatus.INITIATED) {
            return new MockPaymentResultResponse(transaction.getId(), transaction.getStatus().name(), true,
                    "Callback already processed. No state was changed.", targetReference);
        }
        if (gatewayTxnRef != null && !gatewayTxnRef.isBlank() && transaction.getGatewayTxnRef() == null) {
            transaction.setGatewayTxnRef(gatewayTxnRef);
        }
        transaction.setRawCallbackJson(raw);
        if (success) {
            applySuccess(transaction);
            transaction.setStatus(PaymentTxnStatus.SUCCESS);
        } else {
            applyFailure(transaction);
            transaction.setStatus(PaymentTxnStatus.FAILED);
        }
        transactionRepository.save(transaction);
        return new MockPaymentResultResponse(transaction.getId(), transaction.getStatus().name(), false,
                success ? "Payment confirmed." : "Payment marked as failed.", targetReference);
    }

    private void applySuccess(PaymentTransaction transaction) {
        if (transaction.getTargetType() == PaymentTargetType.ORDER) {
            Order order = lockOrder(transaction.getTargetId());
            if (order.getStatus() == com.store.clothing.domain.enums.OrderStatus.EXPIRED
                    || order.getStatus() == com.store.clothing.domain.enums.OrderStatus.CANCELLED) {
                order.setPaymentStatus(PaymentStatus.REFUNDED);
                orderRepository.save(order);
                return;
            }
            if (order.getPaymentStatus() != PaymentStatus.PAID) {
                order.setPaymentStatus(PaymentStatus.PAID);
                if (order.getStatus() == com.store.clothing.domain.enums.OrderStatus.NEW) {
                    order.setStatus(com.store.clothing.domain.enums.OrderStatus.CONFIRMED);
                }
                orderRepository.save(order);
                if (order.getCustomerId() != null) {
                    loyaltyService.recordSpend(order.getCustomerId(), order.getTotalVnd());
                }
            }
        } else if (transaction.getTargetType() == PaymentTargetType.CREDIT_OFFER) {
            CreditOffer offer = offerRepository.findById(transaction.getTargetId())
                    .orElseThrow(() -> new NotFoundException("Credit offer not found"));
            if (transaction.getPayerUserId() == null) {
                throw new BadRequestException("Payment transaction has no payer");
            }
            creditService.grantPurchasedCredits(transaction.getPayerUserId(), offer, transaction.getId());
        }
    }

    private void applyFailure(PaymentTransaction transaction) {
        if (transaction.getTargetType() == PaymentTargetType.ORDER) {
            Order order = lockOrder(transaction.getTargetId());
            if (order.getPaymentStatus() == PaymentStatus.PENDING) {
                order.setPaymentStatus(PaymentStatus.FAILED);
                orderRepository.save(order);
            }
        }
    }

    private String resolveTargetReference(PaymentTransaction transaction) {
        if (transaction.getTargetType() == PaymentTargetType.ORDER) {
            return orderRepository.findById(transaction.getTargetId())
                    .map(Order::getOrderCode).orElse("-");
        }
        return offerRepository.findById(transaction.getTargetId())
                .map(CreditOffer::getCode).orElse("-");
    }

    @Transactional(readOnly = true)
    public MockPaymentInfoResponse mockInfo(UUID transactionId) {
        PaymentTransaction transaction = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new NotFoundException("Payment transaction not found"));
        return new MockPaymentInfoResponse(
                transaction.getId(),
                transaction.getIdempotencyKey(),
                transaction.getAmountVnd(),
                transaction.getStatus().name(),
                transaction.getTargetType().name(),
                resolveTargetReference(transaction),
                transaction.getProvider()
        );
    }

    @Transactional
    public void refundOrder(Order order) {
        order.setPaymentStatus(PaymentStatus.REFUNDED);
        orderRepository.save(order);
    }
}
