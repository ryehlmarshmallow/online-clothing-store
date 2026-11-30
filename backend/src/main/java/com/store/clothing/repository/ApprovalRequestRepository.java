package com.store.clothing.repository;

import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.enums.ApprovalStatus;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApprovalRequestRepository extends JpaRepository<ApprovalRequest, UUID> {
    List<ApprovalRequest> findByStatusOrderByCreatedAtAsc(ApprovalStatus status);
    List<ApprovalRequest> findAllByOrderByCreatedAtDesc();
}
