package com.store.clothing.repository;

import com.store.clothing.domain.entity.TryOnSession;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TryOnSessionRepository extends JpaRepository<TryOnSession, UUID> {

    List<TryOnSession> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<TryOnSession> findByIdAndUserId(UUID id, UUID userId);

    List<TryOnSession> findByInputExpiresAtBeforeAndInputStorageKeyIsNotNull(Instant cutoff);

    List<TryOnSession> findByOutputExpiresAtBeforeAndOutputStorageKeyIsNotNull(Instant cutoff);

    List<TryOnSession> findByUserIdAndInputStorageKeyIsNotNull(UUID userId);

    List<TryOnSession> findByStatusAndCreatedAtBefore(com.store.clothing.domain.enums.TryOnStatus status, Instant cutoff);

    long countByCreatedAtBetween(Instant from, Instant to);

    long countByStatusAndCreatedAtBetween(com.store.clothing.domain.enums.TryOnStatus status, Instant from, Instant to);

    @Query("SELECT COALESCE(SUM(s.estimatedCostVnd), 0) FROM TryOnSession s WHERE s.createdAt >= :from AND s.createdAt < :to")
    long sumEstimatedCost(@Param("from") Instant from, @Param("to") Instant to);
}
