package com.store.clothing.repository;

import com.store.clothing.domain.entity.ConsentRecord;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConsentRecordRepository extends JpaRepository<ConsentRecord, UUID> {
    Optional<ConsentRecord> findFirstByUserIdAndWithdrawnAtIsNullOrderByConsentedAtDesc(UUID userId);
    List<ConsentRecord> findByUserId(UUID userId);
}
