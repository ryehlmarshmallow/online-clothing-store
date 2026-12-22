package com.store.clothing.repository;

import com.store.clothing.domain.entity.Promotion;
import com.store.clothing.domain.enums.PromotionStatus;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PromotionRepository extends JpaRepository<Promotion, UUID> {
    Optional<Promotion> findByCodeIgnoreCase(String code);
    List<Promotion> findAllByOrderByCreatedAtDesc();
    List<Promotion> findByStatus(PromotionStatus status);
}
