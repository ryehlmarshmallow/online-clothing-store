package com.store.clothing.domain.entity;

import com.store.clothing.domain.enums.TryOnStatus;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tryon_sessions", indexes = {
        @Index(name = "idx_tryon_user", columnList = "user_id"),
        @Index(name = "idx_tryon_input_expiry", columnList = "input_expires_at"),
        @Index(name = "idx_tryon_output_expiry", columnList = "output_expires_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
public class TryOnSession {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @EqualsAndHashCode.Include
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id")
    private Product product;

    @Column(name = "consent_id", nullable = false)
    private UUID consentId;

    @Column(name = "input_storage_key", length = 300)
    private String inputStorageKey;

    @Column(name = "input_expires_at")
    private Instant inputExpiresAt;

    @Column(name = "output_storage_key", length = 300)
    private String outputStorageKey;

    @Column(name = "output_expires_at")
    private Instant outputExpiresAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private TryOnStatus status = TryOnStatus.PROCESSING;

    @Column(name = "provider_name", length = 60)
    private String providerName;

    @Column(name = "latency_ms")
    private Integer latencyMs;

    @Column(name = "estimated_cost_vnd", nullable = false)
    private int estimatedCostVnd;

    @Column(name = "credit_ledger_id")
    private UUID creditLedgerId;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "created_at", nullable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();

}
