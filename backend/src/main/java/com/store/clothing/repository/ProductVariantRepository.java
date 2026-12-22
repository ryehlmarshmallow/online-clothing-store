package com.store.clothing.repository;

import com.store.clothing.domain.entity.ProductVariant;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProductVariantRepository extends JpaRepository<ProductVariant, UUID> {

    Optional<ProductVariant> findBySku(String sku);

    List<ProductVariant> findByProductIdOrderBySizeAscColorAsc(UUID productId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from ProductVariant v where v.id = :id")
    Optional<ProductVariant> findByIdForUpdate(@Param("id") UUID id);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE product_variants
               SET reserved_qty = reserved_qty + :qty,
                   version = version + 1
             WHERE id = :variantId
               AND active = TRUE
               AND (stock_qty - reserved_qty) >= :qty
            """, nativeQuery = true)
    int reserveStock(@Param("variantId") UUID variantId, @Param("qty") int qty);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE product_variants
               SET reserved_qty = GREATEST(reserved_qty - :qty, 0),
                   version = version + 1
             WHERE id = :variantId
            """, nativeQuery = true)
    int releaseStock(@Param("variantId") UUID variantId, @Param("qty") int qty);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE product_variants
               SET stock_qty = stock_qty - :qty,
                   reserved_qty = reserved_qty - :qty,
                   version = version + 1
             WHERE id = :variantId
               AND stock_qty >= :qty
               AND reserved_qty >= :qty
            """, nativeQuery = true)
    int fulfillStock(@Param("variantId") UUID variantId, @Param("qty") int qty);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE product_variants
               SET stock_qty = stock_qty + :qty,
                   version = version + 1
             WHERE id = :variantId
            """, nativeQuery = true)
    int restock(@Param("variantId") UUID variantId, @Param("qty") int qty);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE product_variants
               SET stock_qty = stock_qty + :delta,
                   version = version + 1
             WHERE id = :variantId
               AND (stock_qty + :delta) >= reserved_qty
               AND (stock_qty + :delta) >= 0
            """, nativeQuery = true)
    int adjustStock(@Param("variantId") UUID variantId, @Param("delta") int delta);

    @Query(value = "SELECT COALESCE(SUM(stock_qty), 0) FROM product_variants", nativeQuery = true)
    long sumStockQty();
}
