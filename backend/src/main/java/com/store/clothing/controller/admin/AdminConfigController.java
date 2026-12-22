package com.store.clothing.controller.admin;

import com.store.clothing.dto.request.SystemConfigUpdateRequest;
import com.store.clothing.dto.response.ConfigResponse;
import com.store.clothing.service.SystemConfigService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/configs")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminConfigController {

    private final SystemConfigService configService;

    @GetMapping
    public ResponseEntity<List<ConfigResponse>> list() {
        return ResponseEntity.ok(configService.list());
    }

    @PutMapping
    public ResponseEntity<List<ConfigResponse>> update(
            @Valid @RequestBody List<SystemConfigUpdateRequest> requests) {
        for (SystemConfigUpdateRequest request : requests) {
            configService.update(request.configKey(), request.configValue());
        }
        return ResponseEntity.ok(configService.list());
    }
}
