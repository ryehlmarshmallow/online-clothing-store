package com.store.clothing.service;

import com.store.clothing.common.NotFoundException;
import com.store.clothing.common.PageResponse;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.dto.response.ProductDetailResponse;
import com.store.clothing.dto.response.ProductSummaryResponse;
import com.store.clothing.repository.ProductRepository;

import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;

    @Transactional(readOnly = true)
    public PageResponse<ProductSummaryResponse> list(String q, String category, String size, String color,
                                                      Long minPrice, Long maxPrice, String sort,
                                                      int page, int pageSize) {
        int safePage = Math.max(0, page);
        int safeSize = Math.clamp(pageSize, 1, 48);
        Sort ordering = switch (sort == null ? "featured" : sort.toLowerCase(Locale.ROOT)) {
            case "price_asc" -> Sort.by(Sort.Direction.ASC, "basePriceVnd");
            case "price_desc" -> Sort.by(Sort.Direction.DESC, "basePriceVnd");
            case "name_asc" -> Sort.by(Sort.Direction.ASC, "name");
            case "newest" -> Sort.by(Sort.Direction.DESC, "createdAt");
            default -> Sort.by(Sort.Direction.DESC, "createdAt");
        };
        Pageable pageable = PageRequest.of(safePage, safeSize, ordering);
        Specification<Product> specification = buildSpecification(q, category, size, color, minPrice, maxPrice, true);
        Page<Product> products = productRepository.findAll(specification, pageable);
        return PageResponse.from(products, ProductSummaryResponse::fromActive);
    }

    @Transactional(readOnly = true)
    public ProductDetailResponse getBySlug(String slug) {
        Product product = productRepository.findBySlug(slug)
                .filter(p -> p.getStatus() == ProductStatus.ACTIVE)
                .orElseThrow(() -> new NotFoundException("Product not found"));
        return ProductDetailResponse.fromActive(product);
    }

    @Transactional(readOnly = true)
    public Product getEntityBySlug(String slug) {
        return productRepository.findBySlug(slug)
                .filter(p -> p.getStatus() == ProductStatus.ACTIVE)
                .orElseThrow(() -> new NotFoundException("Product not found"));
    }

    @Transactional(readOnly = true)
    public Product getEntity(UUID id) {
        return productRepository.findById(id).orElseThrow(() -> new NotFoundException("Product not found"));
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductSummaryResponse> adminList(String q, ProductStatus status, int page, int pageSize) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(pageSize, 1, 100),
                Sort.by(Sort.Direction.DESC, "updatedAt"));
        Specification<Product> specification = buildSpecification(q, null, null, null, null, null, false);
        if (status != null) {
            specification = specification.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        return PageResponse.from(productRepository.findAll(specification, pageable), ProductSummaryResponse::from);
    }

    private Specification<Product> buildSpecification(String q, String category, String size, String color,
                                                      Long minPrice, Long maxPrice, boolean activeOnly) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (activeOnly) {
                predicates.add(cb.equal(root.get("status"), ProductStatus.ACTIVE));
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), like),
                        cb.like(cb.lower(root.get("slug")), like),
                        cb.like(cb.lower(root.get("category")), like)
                ));
            }
            if (category != null && !category.isBlank() && !"all".equalsIgnoreCase(category)) {
                predicates.add(cb.equal(cb.lower(root.get("category")), category.trim().toLowerCase(Locale.ROOT)));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("basePriceVnd"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("basePriceVnd"), maxPrice));
            }
            if (size != null && !size.isBlank()) {
                predicates.add(variantExists(query, cb, root, "size", size.trim()));
            }
            if (color != null && !color.isBlank()) {
                predicates.add(variantExists(query, cb, root, "color", color.trim()));
            }
            query.distinct(true);
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private Predicate variantExists(jakarta.persistence.criteria.CriteriaQuery<?> query,
                                    jakarta.persistence.criteria.CriteriaBuilder cb, Root<Product> root,
                                    String field, String value) {
        Subquery<UUID> subquery = query.subquery(UUID.class);
        Root<ProductVariant> variant = subquery.from(ProductVariant.class);
        subquery.select(variant.get("id")).where(
                cb.equal(variant.get("product"), root),
                cb.equal(cb.lower(variant.get(field)), value.toLowerCase(Locale.ROOT)),
                cb.isTrue(variant.get("active"))
        );
        return cb.exists(subquery);
    }
}
