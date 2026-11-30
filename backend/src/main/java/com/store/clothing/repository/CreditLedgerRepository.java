package com.store.clothing.repository;

import com.store.clothing.domain.entity.CreditLedgerEntry;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface CreditLedgerRepository extends JpaRepository<CreditLedgerEntry, UUID> {

    List<CreditLedgerEntry> findByUserIdOrderByCreatedAtDesc(UUID userId);

    boolean existsByIdempotencyKey(String idempotencyKey);

    @Query("""
            select coalesce(sum(c.creditsDelta), 0)
              from CreditLedgerEntry c
             where c.userId = :userId
               and (c.expiresAt is null or c.expiresAt > :now)
            """)
    long sumActiveCredits(@Param("userId") UUID userId, @Param("now") Instant now);

    @Query("""
            select coalesce(sum(c.creditsDelta), 0)
              from CreditLedgerEntry c
             where c.userId = :userId
               and c.entryType = com.store.clothing.domain.enums.LedgerEntryType.CONSUME_TRYON
               and c.createdAt >= :from and c.createdAt < :to
            """)
    long sumConsumedBetween(@Param("userId") UUID userId, @Param("from") Instant from, @Param("to") Instant to);
}
