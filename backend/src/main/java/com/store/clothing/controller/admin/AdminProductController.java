package com.store.clothing.controller.admin;

import com.store.clothing.common.PageResponse;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.dto.request.ProductUpsertRequest;
import com.store.clothing.dto.request.VariantUpsertRequest;
import com.store.clothing.dto.response.ProductDetailResponse;
import com.store.clothing.dto.response.ProductSummaryResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.ProductAdminService;
import com.store.clothing.service.ProductService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/products")
@PreAuthorize("hasAnyRole('STAFF','MANAGER','ADMIN')")
@RequiredArgsConstructor
public class AdminProductController {

    private final ProductService productService;
    private final ProductAdminService productAdminService;

    @GetMapping
    public ResponseEntity<PageResponse<ProductSummaryResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ProductStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(productService.adminList(q, status, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProductDetailResponse> get(@PathVariable UUID id) {
        return ResponseEntity.ok(productAdminService.get(id));
    }

    @PostMapping
    public ResponseEntity<ProductDetailResponse> create(@Valid @RequestBody ProductUpsertRequest request,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(productAdminService.create(request, principal.id()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ProductDetailResponse> update(@PathVariable UUID id,
                                                        @Valid @RequestBody ProductUpsertRequest request,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(productAdminService.update(id, request, principal.role(), principal.id()));
    }

    @PostMapping("/{id}/variants")
    public ResponseEntity<ProductDetailResponse> addVariant(@PathVariable UUID id,
                                                            @Valid @RequestBody VariantUpsertRequest request,
                                                            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(productAdminService.addVariant(id, request, principal.id()));
    }

    @PutMapping("/{id}/variants/{variantId}")
    public ResponseEntity<ProductDetailResponse> updateVariant(@PathVariable UUID id,
                                                               @PathVariable UUID variantId,
                                                               @Valid @RequestBody VariantUpsertRequest request,
                                                               @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(
                productAdminService.updateVariant(id, variantId, request, principal.role(), principal.id()));
    }
}
