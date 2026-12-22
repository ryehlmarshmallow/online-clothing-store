package com.store.clothing.repository;

import com.store.clothing.domain.entity.ReturnCase;
import com.store.clothing.domain.enums.ReturnCaseStatus;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReturnCaseRepository extends JpaRepository<ReturnCase, UUID> {
    List<ReturnCase> findAllByOrderByCreatedAtDesc();
    List<ReturnCase> findByStatus(ReturnCaseStatus status);
    boolean existsByOrderId(UUID orderId);
    Optional<ReturnCase> findByIdAndOrderCustomerId(UUID id, UUID customerId);
}
