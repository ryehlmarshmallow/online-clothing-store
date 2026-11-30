package com.store.clothing.service;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.ConflictException;
import com.store.clothing.common.InsufficientStockException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.common.OperatingHoursCalculator;
import com.store.clothing.common.PageResponse;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.entity.OrderItem;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.entity.Promotion;
import com.store.clothing.domain.entity.StockMovement;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;
import com.store.clothing.domain.enums.OrderStatus;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.PaymentStatus;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.PromotionStatus;
import com.store.clothing.domain.enums.StockMovementType;
import com.store.clothing.dto.request.CheckoutItemRequest;
import com.store.clothing.dto.request.CheckoutRequest;
import com.store.clothing.dto.request.ShipOrderRequest;
import com.store.clothing.dto.response.CheckoutResponse;
import com.store.clothing.dto.response.OrderItemResponse;
import com.store.clothing.dto.response.OrderResponse;
import com.store.clothing.dto.response.PaymentInitResponse;
import com.store.clothing.dto.response.PublicOrderResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.repository.PromotionRepository;
import com.store.clothing.repository.StockMovementRepository;
import com.store.clothing.repository.UserRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrderService {

    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyMMdd");
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final OrderRepository orderRepository;
    private final ProductVariantRepository variantRepository;
    private final PromotionRepository promotionRepository;
    private final UserRepository userRepository;
    private final StockMovementRepository stockMovementRepository;
    private final ApprovalRequestRepository approvalRepository;
    private final PaymentService paymentService;
    private final LoyaltyService loyaltyService;
    private final SystemConfigService configService;
    private final EntityManager entityManager;

    private Order lockOrder(UUID orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new NotFoundException("Order not found"));
        entityManager.lock(order, LockModeType.PESSIMISTIC_WRITE);
        return order;
    }

    @Transactional
    public CheckoutResponse checkout(CheckoutRequest request, UUID customerId) {
        Map<UUID, Integer> quantities = mergeItems(request.items());
        List<Line> lines = new ArrayList<>();
        long subtotal = 0;
        for (Map.Entry<UUID, Integer> entry : quantities.entrySet()) {
            ProductVariant variant = variantRepository.findById(entry.getKey())
                    .orElseThrow(() -> new NotFoundException("A cart item is no longer available"));
            Product product = variant.getProduct();
            if (!variant.isActive() || product.getStatus() != ProductStatus.ACTIVE) {
                throw new ConflictException("VARIANT_UNAVAILABLE",
                        product.getName() + " (" + variant.getSize() + ", " + variant.getColor()
                                + ") is no longer available");
            }
            long unitPrice = variant.getPriceOverrideVnd() != null
                    ? variant.getPriceOverrideVnd() : product.getBasePriceVnd();
            int quantity = entry.getValue();
            if (variant.getStockQty() - variant.getReservedQty() < quantity) {
                throw new InsufficientStockException(product.getName() + " (" + variant.getSize() + ", "
                        + variant.getColor() + ") does not have enough stock");
            }
            lines.add(new Line(variant.getId(), product.getName(), product.getSlug(), product.getThumbnailKey(),
                    variant.getSku(), variant.getSize(), variant.getColor(), unitPrice, quantity));
            subtotal += unitPrice * quantity;
        }

        long promotionDiscount = 0;
        if (request.promotionCode() != null && !request.promotionCode().isBlank()) {
            Promotion promotion = promotionRepository.findByCodeIgnoreCase(request.promotionCode().trim())
                    .filter(p -> p.getStatus() == PromotionStatus.ACTIVE)
                    .filter(p -> !Instant.now().isBefore(p.getStartsAt()) && !Instant.now().isAfter(p.getEndsAt()))
                    .orElseThrow(() -> new BadRequestException("PROMOTION_INVALID", "Promotion code is invalid or expired"));
            promotionDiscount = subtotal * promotion.getDiscountPercent() / 100;
        }
        long vipDiscount = 0;
        if (customerId != null) {
            User user = userRepository.findById(customerId).orElse(null);
            if (user != null) {
                int percent = loyaltyService.discountPercentFor(user.getVipTier());
                vipDiscount = (subtotal - promotionDiscount) * percent / 100;
            }
        }
        long discount = Math.min(subtotal, promotionDiscount + vipDiscount);
        long total = subtotal - discount;

        for (Line line : lines) {
            int updated = variantRepository.reserveStock(line.variantId(), line.quantity());
            if (updated == 0) {
                throw new InsufficientStockException(line.productName() + " (" + line.size() + ", "
                        + line.color() + ") just sold out. Please review your cart.");
            }
        }

        Order order = new Order();
        order.setOrderCode(nextOrderCode());
        order.setCustomerId(customerId);
        order.setRecipientName(request.recipientName().trim());
        order.setRecipientPhone(request.recipientPhone());
        order.setShippingAddress(request.shippingAddress().trim());
        order.setPaymentMethod(request.paymentMethod());
        order.setPaymentStatus(PaymentStatus.PENDING);
        order.setStatus(OrderStatus.NEW);
        order.setSubtotalVnd(subtotal);
        order.setDiscountVnd(discount);
        order.setTotalVnd(total);
        order.setReservationExpiresAt(calculateReservationExpiry());
        order.setUtmSource(trimToNull(request.utmSource()));
        order.setUtmCampaign(trimToNull(request.utmCampaign()));
        orderRepository.save(order);

        for (Line line : lines) {
            ProductVariant variantRef = variantRepository.getReferenceById(line.variantId());
            OrderItem item = new OrderItem();
            item.setVariant(variantRef);
            item.setProductNameSnapshot(line.productName());
            item.setSkuSnapshot(line.sku());
            item.setSizeSnapshot(line.size());
            item.setColorSnapshot(line.color());
            item.setUnitPriceVnd(line.unitPrice());
            item.setQuantity(line.quantity());
            order.addItem(item);

            StockMovement movement = new StockMovement();
            movement.setVariant(variantRef);
            movement.setMovementType(StockMovementType.RESERVE);
            movement.setQuantityDelta(line.quantity());
            movement.setReferenceCode(order.getOrderCode());
            movement.setNote("Stock reserved at checkout");
            movement.setPerformedBy(customerId);
            stockMovementRepository.save(movement);
        }
        order = orderRepository.save(order);

        PaymentInitResponse payment = paymentService.initiateOrderPayment(order, request.paymentMethod());
        return new CheckoutResponse(toResponse(order), payment, payment != null);
    }

    private Map<UUID, Integer> mergeItems(List<CheckoutItemRequest> items) {
        Map<UUID, Integer> quantities = new LinkedHashMap<>();
        for (CheckoutItemRequest item : items) {
            int merged = quantities.merge(item.variantId(), item.quantity(), Integer::sum);
            if (merged > 10) {
                throw new BadRequestException("QUANTITY_LIMIT", "Quantity per item is limited to 10");
            }
        }
        return quantities;
    }

    private Instant calculateReservationExpiry() {
        LocalTime open = LocalTime.parse(configService.get("operating_hours_start", "09:00"));
        LocalTime close = LocalTime.parse(configService.get("operating_hours_end", "21:00"));
        int holdMinutes = configService.getInt("reservation_hold_minutes", 120);
        return OperatingHoursCalculator.calculateExpiry(ZonedDateTime.now(VIETNAM),
                Duration.ofMinutes(holdMinutes), open, close).toInstant();
    }

    private String nextOrderCode() {
        for (int attempt = 0; attempt < 5; attempt++) {
            StringBuilder suffix = new StringBuilder();
            for (int i = 0; i < 6; i++) {
                suffix.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
            }
            String code = "ORD-" + DAY.format(ZonedDateTime.now(VIETNAM)) + "-" + suffix;
            if (orderRepository.findByOrderCode(code).isEmpty()) {
                return code;
            }
        }
        throw new IllegalStateException("Could not generate a unique order code");
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> customerOrders(UUID customerId) {
        return orderRepository.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getForCustomer(UUID orderId, UUID customerId) {
        Order order = orderRepository.findById(orderId)
                .filter(o -> customerId.equals(o.getCustomerId()))
                .orElseThrow(() -> new NotFoundException("Order not found"));
        return toResponse(order);
    }

    @Transactional(readOnly = true)
    public PublicOrderResponse track(String orderCode, String phone) {
        Order order = orderRepository.findByOrderCodeAndRecipientPhone(orderCode, phone)
                .orElseThrow(() -> new NotFoundException("No order matches that code and phone number"));
        return new PublicOrderResponse(
                order.getOrderCode(),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getTotalVnd(),
                order.getRecipientName(),
                maskPhone(order.getRecipientPhone()),
                maskAddress(order.getShippingAddress()),
                order.getCarrierName(),
                order.getTrackingNumber(),
                order.getReservationExpiresAt(),
                order.getCreatedAt(),
                order.getItems().stream().map(OrderItemResponse::from).toList()
        );
    }

    @Transactional
    public OrderResponse cancelByCustomer(UUID orderId, UUID customerId) {
        Order order = lockOrder(orderId);
        if (!customerId.equals(order.getCustomerId())) {
            throw new NotFoundException("Order not found");
        }
        return cancel(order, true, customerId);
    }

    @Transactional
    public OrderResponse cancelByStaff(UUID orderId, UUID actorId) {
        return cancel(lockOrder(orderId), false, actorId);
    }

    private OrderResponse cancel(Order order, boolean requireOwnership, UUID actorId) {
        if (order.getStatus() == OrderStatus.SHIPPED || order.getStatus() == OrderStatus.COMPLETED) {
            throw new ConflictException("CANCEL_NOT_ALLOWED", "Orders cannot be cancelled after shipment");
        }
        if (order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == OrderStatus.EXPIRED) {
            throw new ConflictException("CANCEL_NOT_ALLOWED", "This order is already closed");
        }
        for (OrderItem item : order.getItems()) {
            variantRepository.releaseStock(item.getVariant().getId(), item.getQuantity());
            StockMovement movement = new StockMovement();
            movement.setVariant(item.getVariant());
            movement.setMovementType(StockMovementType.RELEASE);
            movement.setQuantityDelta(item.getQuantity());
            movement.setReferenceCode(order.getOrderCode());
            movement.setNote(requireOwnership ? "Cancelled by customer" : "Cancelled by back-office");
            stockMovementRepository.save(movement);
        }
        if (order.getPaymentStatus() == PaymentStatus.PAID) {
            UUID requester = requireOwnership ? order.getCustomerId() : actorId;
            if (requester == null) {
                throw new BadRequestException("REQUESTER_REQUIRED",
                        "An acting user is required to request a cancellation refund");
            }
            ApprovalRequest approval = new ApprovalRequest();
            approval.setRequestType(ApprovalType.REFUND);
            approval.setTargetEntity("ORDER");
            approval.setTargetId(order.getId());
            approval.setPayloadJson("{\"orderId\":\"" + order.getId() + "\",\"amount\":" + order.getTotalVnd() + "}");
            approval.setJustification("Refund required after order cancellation " + order.getOrderCode());
            approval.setRequestedBy(requester);
            approval.setStatus(ApprovalStatus.PENDING);
            approval.setCreatedAt(Instant.now());
            approvalRepository.save(approval);
        }
        order.setStatus(OrderStatus.CANCELLED);
        if (order.getPaymentStatus() == PaymentStatus.PENDING) {
            order.setPaymentStatus(PaymentStatus.FAILED);
        }
        orderRepository.save(order);
        return toResponse(order);
    }

    @Transactional
    public OrderResponse confirm(UUID orderId) {
        Order order = requireStatus(orderId, OrderStatus.NEW);
        if (order.getPaymentMethod() != PaymentMethod.COD && order.getPaymentStatus() != PaymentStatus.PAID) {
            throw new BadRequestException("PAYMENT_REQUIRED", "Online orders must be paid before confirmation");
        }
        order.setStatus(OrderStatus.CONFIRMED);
        return toResponse(orderRepository.save(order));
    }

    @Transactional
    public OrderResponse prepare(UUID orderId) {
        Order order = requireStatus(orderId, OrderStatus.CONFIRMED);
        order.setStatus(OrderStatus.PREPARING);
        return toResponse(orderRepository.save(order));
    }

    @Transactional
    public OrderResponse ship(UUID orderId, ShipOrderRequest request) {
        Order order = requireStatus(orderId, OrderStatus.PREPARING);
        for (OrderItem item : order.getItems()) {
            int updated = variantRepository.fulfillStock(item.getVariant().getId(), item.getQuantity());
            if (updated == 0) {
                throw new ConflictException("STOCK_FULFILLMENT_FAILED",
                        "Reserved stock is no longer available for " + item.getSkuSnapshot());
            }
            StockMovement movement = new StockMovement();
            movement.setVariant(item.getVariant());
            movement.setMovementType(StockMovementType.FULFILL_DEDUCT);
            movement.setQuantityDelta(-item.getQuantity());
            movement.setReferenceCode(order.getOrderCode());
            movement.setNote("Stock deducted at shipment");
            stockMovementRepository.save(movement);
        }
        order.setCarrierName(request.carrierName().trim());
        order.setTrackingNumber(request.trackingNumber().trim());
        order.setStatus(OrderStatus.SHIPPED);
        return toResponse(orderRepository.save(order));
    }

    @Transactional
    public OrderResponse complete(UUID orderId) {
        Order order = requireStatus(orderId, OrderStatus.SHIPPED);
        order.setStatus(OrderStatus.COMPLETED);
        order.setCompletedAt(Instant.now());
        if (order.getPaymentMethod() == PaymentMethod.COD && order.getPaymentStatus() != PaymentStatus.PAID) {
            order.setPaymentStatus(PaymentStatus.PAID);
            if (order.getCustomerId() != null) {
                loyaltyService.recordSpend(order.getCustomerId(), order.getTotalVnd());
            }
        }
        return toResponse(orderRepository.save(order));
    }

    private Order requireStatus(UUID orderId, OrderStatus expected) {
        Order order = lockOrder(orderId);
        if (order.getStatus() != expected) {
            throw new ConflictException("INVALID_TRANSITION",
                    "Order must be " + expected + " before this action, but is " + order.getStatus());
        }
        return order;
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> adminList(OrderStatus status, String q, int page, int pageSize) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(pageSize, 1, 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        Specification<Order> specification = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("orderCode")), like),
                        cb.like(cb.lower(root.get("recipientName")), like),
                        cb.like(cb.lower(root.get("recipientPhone")), like)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
        Page<Order> orders = orderRepository.findAll(specification, pageable);
        return PageResponse.from(orders, this::toResponse);
    }

    @Transactional(readOnly = true)
    public OrderResponse adminGet(UUID orderId) {
        return orderRepository.findById(orderId).map(this::toResponse)
                .orElseThrow(() -> new NotFoundException("Order not found"));
    }

    /** Response mapper. Deliberately not transactional: it always runs inside a caller's transaction. */
    public OrderResponse toResponse(Order order) {
        List<OrderItemResponse> items = order.getItems().stream().map(OrderItemResponse::from).toList();
        String email = order.getCustomerId() == null ? null
                : userRepository.findById(order.getCustomerId()).map(User::getEmail).orElse(null);
        boolean canCancel = order.getStatus() == OrderStatus.NEW || order.getStatus() == OrderStatus.CONFIRMED;
        int returnWindowDays = Math.max(0, configService.getInt("return_window_days", 7));
        boolean canReturn = order.getStatus() == OrderStatus.COMPLETED
                && order.getCompletedAt() != null
                && order.getCompletedAt().isAfter(Instant.now().minus(Duration.ofDays(returnWindowDays)));
        return new OrderResponse(
                order.getId(),
                order.getOrderCode(),
                order.getCustomerId(),
                email,
                order.getRecipientName(),
                order.getRecipientPhone(),
                order.getShippingAddress(),
                order.getPaymentMethod(),
                order.getPaymentStatus(),
                order.getStatus(),
                order.getSubtotalVnd(),
                order.getDiscountVnd(),
                order.getTotalVnd(),
                order.getReservationExpiresAt(),
                order.getCarrierName(),
                order.getTrackingNumber(),
                order.getUtmSource(),
                order.getUtmCampaign(),
                order.getCreatedAt(),
                order.getUpdatedAt(),
                order.getCompletedAt(),
                items,
                canCancel,
                canReturn
        );
    }

    @Transactional
    public int expireOverdueReservations() {
        List<Order> expired = orderRepository.findByStatusAndReservationExpiresAtBefore(
                OrderStatus.NEW, Instant.now());
        for (Order orderSummary : expired) {
            Order order;
            try {
                order = lockOrder(orderSummary.getId());
            } catch (NotFoundException ex) {
                continue;
            }
            if (order.getStatus() != OrderStatus.NEW) {
                continue;
            }
            for (OrderItem item : order.getItems()) {
                variantRepository.releaseStock(item.getVariant().getId(), item.getQuantity());
                StockMovement movement = new StockMovement();
                movement.setVariant(item.getVariant());
                movement.setMovementType(StockMovementType.RELEASE);
                movement.setQuantityDelta(item.getQuantity());
                movement.setReferenceCode(order.getOrderCode());
                movement.setNote("Reservation expired");
                stockMovementRepository.save(movement);
            }
            order.setStatus(OrderStatus.EXPIRED);
            if (order.getPaymentStatus() == PaymentStatus.PENDING) {
                order.setPaymentStatus(PaymentStatus.FAILED);
            }
            orderRepository.save(order);
        }
        return expired.size();
    }

    private String maskPhone(String phone) {
        if (phone == null || phone.length() < 6) {
            return "***";
        }
        return phone.substring(0, 3) + "***" + phone.substring(phone.length() - 3);
    }

    private String maskAddress(String address) {
        if (address == null) {
            return "***";
        }
        return address.length() <= 6 ? "***" : address.substring(0, 6) + "...";
    }

    private record Line(UUID variantId, String productName, String productSlug, String thumbnailKey,
                        String sku, String size, String color, long unitPrice, int quantity) {
    }
}
