package com.store.clothing.repository;

import com.store.clothing.domain.entity.PaymentTransaction;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, UUID> {

    Optional<PaymentTransaction> findByIdempotencyKey(String idempotencyKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from PaymentTransaction t where t.idempotencyKey = :idempotencyKey")
    Optional<PaymentTransaction> findByIdempotencyKeyForUpdate(@Param("idempotencyKey") String idempotencyKey);

    @Query(value = """
            SELECT COALESCE(SUM(amount_vnd), 0)
              FROM payment_transactions
             WHERE target_type = 'CREDIT_OFFER'
               AND status = 'SUCCESS'
               AND created_at >= :from AND created_at < :to
            """, nativeQuery = true)
    long sumCreditRevenue(@Param("from") Instant from, @Param("to") Instant to);
}
