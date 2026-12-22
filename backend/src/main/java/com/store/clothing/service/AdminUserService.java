package com.store.clothing.service;

import com.store.clothing.common.ConflictException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.dto.request.CreditAdjustmentRequest;
import com.store.clothing.dto.response.ApprovalResponse;
import com.store.clothing.dto.response.UserResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserRepository userRepository;
    private final ApprovalRequestRepository approvalRepository;

    @Transactional(readOnly = true)
    public List<UserResponse> list() {
        return userRepository.findAll().stream()
                .sorted(Comparator.comparing(User::getCreatedAt))
                .map(UserResponse::from).toList();
    }

    @Transactional
    public UserResponse updateRole(UUID userId, Role role) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("User not found"));
        if (user.getRole() == Role.ADMIN && role != Role.ADMIN && userRepository.countByRole(Role.ADMIN) <= 1) {
            throw new ConflictException("LAST_ADMIN", "At least one administrator account must remain");
        }
        user.setRole(role);
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public ApprovalResponse requestCreditAdjustment(CreditAdjustmentRequest request, UUID requestedBy) {
        User user = userRepository.findById(request.userId())
                .orElseThrow(() -> new NotFoundException("User not found"));
        ApprovalRequest approval = new ApprovalRequest();
        approval.setRequestType(com.store.clothing.domain.enums.ApprovalType.CREDIT_ADJUSTMENT);
        approval.setTargetEntity("USER");
        approval.setTargetId(user.getId());
        approval.setPayloadJson("{\"userId\":\"" + user.getId() + "\",\"delta\":" + request.creditsDelta() + "}");
        approval.setJustification(request.justification().trim());
        approval.setRequestedBy(requestedBy);
        approval.setStatus(com.store.clothing.domain.enums.ApprovalStatus.PENDING);
        approval.setCreatedAt(Instant.now());
        ApprovalRequest saved = approvalRepository.save(approval);
        return new ApprovalResponse(saved.getId(), saved.getRequestType(), saved.getTargetEntity(),
                saved.getTargetId(), saved.getPayloadJson(), saved.getJustification(), saved.getRequestedBy(),
                saved.getStatus(), saved.getReviewedBy(), saved.getReviewNote(), saved.getReviewedAt(),
                saved.getCreatedAt());
    }
}
