package com.store.clothing.controller.storefront;

import com.store.clothing.common.PageResponse;
import com.store.clothing.dto.response.ProductDetailResponse;
import com.store.clothing.dto.response.ProductSummaryResponse;
import com.store.clothing.service.ProductService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductService productService;

    @GetMapping
    public ResponseEntity<PageResponse<ProductSummaryResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String size,
            @RequestParam(required = false) String color,
            @RequestParam(required = false) Long minPrice,
            @RequestParam(required = false) Long maxPrice,
            @RequestParam(required = false, defaultValue = "featured") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int pageSize) {
        return ResponseEntity.ok(productService.list(q, category, size, color, minPrice, maxPrice, sort, page, pageSize));
    }

    @GetMapping("/{slug}")
    public ResponseEntity<ProductDetailResponse> detail(@PathVariable String slug) {
        return ResponseEntity.ok(productService.getBySlug(slug));
    }
}
