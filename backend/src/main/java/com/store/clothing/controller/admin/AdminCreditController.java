package com.store.clothing.controller.admin;

import com.store.clothing.dto.request.CreditAdjustmentRequest;
import com.store.clothing.dto.response.ApprovalResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.AdminUserService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/credits")
@PreAuthorize("hasAnyRole('STAFF','MANAGER','ADMIN')")
@RequiredArgsConstructor
public class AdminCreditController {

    private final AdminUserService adminUserService;

    @PostMapping("/adjustments")
    public ResponseEntity<ApprovalResponse> requestAdjustment(
            @Valid @RequestBody CreditAdjustmentRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminUserService.requestCreditAdjustment(request, principal.id()));
    }
}
