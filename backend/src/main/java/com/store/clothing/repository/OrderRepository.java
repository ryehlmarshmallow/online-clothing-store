package com.store.clothing.repository;

import com.store.clothing.domain.entity.Order;
import com.store.clothing.domain.enums.OrderStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrderRepository extends JpaRepository<Order, UUID>, JpaSpecificationExecutor<Order> {

    Optional<Order> findByOrderCode(String orderCode);

    Optional<Order> findByOrderCodeAndRecipientPhone(String orderCode, String recipientPhone);

    List<Order> findByCustomerIdOrderByCreatedAtDesc(UUID customerId);

    List<Order> findByStatusAndReservationExpiresAtBefore(OrderStatus status, Instant cutoff);

    long countByStatus(OrderStatus status);

    @Query(value = """
            SELECT COALESCE(SUM(total_vnd), 0) FROM orders
             WHERE payment_status = 'PAID'
               AND status <> 'CANCELLED'
               AND created_at >= :from AND created_at < :to
            """, nativeQuery = true)
    long sumPaidRevenue(@Param("from") Instant from, @Param("to") Instant to);

    @Query(value = """
            SELECT COUNT(*) FROM orders
             WHERE payment_status = 'PAID'
               AND status <> 'CANCELLED'
               AND created_at >= :from AND created_at < :to
            """, nativeQuery = true)
    long countPaidOrders(@Param("from") Instant from, @Param("to") Instant to);

    @Query(value = """
            SELECT COALESCE(SUM(oi.quantity), 0)
              FROM order_items oi
              JOIN orders o ON o.id = oi.order_id
             WHERE o.payment_status = 'PAID'
               AND o.status IN ('SHIPPED', 'COMPLETED')
               AND o.created_at >= :from AND o.created_at < :to
            """, nativeQuery = true)
    long sumUnitsSold(@Param("from") Instant from, @Param("to") Instant to);

    @Query(value = """
            SELECT COUNT(*) FROM orders
             WHERE status = 'CANCELLED' AND created_at >= :from AND created_at < :to
            """, nativeQuery = true)
    long countCancelled(@Param("from") Instant from, @Param("to") Instant to);

    @Query(value = "SELECT COUNT(*) FROM orders WHERE status IN ('SHIPPED', 'COMPLETED')", nativeQuery = true)
    long countFulfilled();

    @Query(value = "SELECT COUNT(DISTINCT order_id) FROM order_items WHERE variant_id = :variantId", nativeQuery = true)
    long countOrdersForVariant(@Param("variantId") UUID variantId);

    @Query(value = """
            SELECT CAST(created_at AS date) AS day, COALESCE(SUM(total_vnd), 0), COUNT(*)
              FROM orders
             WHERE payment_status = 'PAID'
               AND status <> 'CANCELLED'
               AND created_at >= :from AND created_at < :to
             GROUP BY CAST(created_at AS date)
             ORDER BY day
            """, nativeQuery = true)
    List<Object[]> dailyRevenue(@Param("from") Instant from, @Param("to") Instant to);

    @Query(value = """
            SELECT oi.product_name_snapshot, COALESCE(SUM(oi.quantity), 0), COALESCE(SUM(oi.quantity * oi.unit_price_vnd), 0)
              FROM order_items oi
              JOIN orders o ON o.id = oi.order_id
             WHERE o.payment_status = 'PAID'
               AND o.status <> 'CANCELLED'
               AND o.created_at >= :from AND o.created_at < :to
             GROUP BY oi.product_name_snapshot
             ORDER BY 3 DESC
             LIMIT 5
            """, nativeQuery = true)
    List<Object[]> topProducts(@Param("from") Instant from, @Param("to") Instant to);
}
