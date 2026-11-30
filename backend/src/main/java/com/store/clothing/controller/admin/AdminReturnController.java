package com.store.clothing.controller.admin;

import com.store.clothing.dto.request.ReturnInspectRequest;
import com.store.clothing.dto.response.ReturnResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.ReturnService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/returns")
@PreAuthorize("hasAnyRole('STAFF','MANAGER','ADMIN')")
@RequiredArgsConstructor
public class AdminReturnController {

    private final ReturnService returnService;

    @GetMapping
    public ResponseEntity<List<ReturnResponse>> list() {
        return ResponseEntity.ok(returnService.adminList());
    }

    @PatchMapping("/{id}/inspect")
    public ResponseEntity<ReturnResponse> inspect(@PathVariable UUID id,
                                                  @Valid @RequestBody ReturnInspectRequest request,
                                                  @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(returnService.inspect(id, request, principal.id()));
    }
}
