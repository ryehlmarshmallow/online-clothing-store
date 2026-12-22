package com.store.clothing.controller.admin;

import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.dto.request.ApprovalDecisionRequest;
import com.store.clothing.dto.response.ApprovalResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.ApprovalService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/approvals")
@PreAuthorize("hasAnyRole('MANAGER','ADMIN')")
@RequiredArgsConstructor
public class AdminApprovalController {

    private final ApprovalService approvalService;

    @GetMapping
    public ResponseEntity<List<ApprovalResponse>> list(
            @RequestParam(required = false) ApprovalStatus status) {
        return ResponseEntity.ok(approvalService.list(status == null ? ApprovalStatus.PENDING : status));
    }

    @PostMapping("/{id}/approve")
    public ResponseEntity<ApprovalResponse> approve(@PathVariable UUID id,
                                                    @Valid @RequestBody(required = false) ApprovalDecisionRequest request,
                                                    @AuthenticationPrincipal UserPrincipal principal) {
        String note = request == null ? null : request.note();
        return ResponseEntity.ok(approvalService.approve(id, principal.id(), note));
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<ApprovalResponse> reject(@PathVariable UUID id,
                                                   @Valid @RequestBody(required = false) ApprovalDecisionRequest request,
                                                   @AuthenticationPrincipal UserPrincipal principal) {
        String note = request == null ? null : request.note();
        return ResponseEntity.ok(approvalService.reject(id, principal.id(), note));
    }
}
