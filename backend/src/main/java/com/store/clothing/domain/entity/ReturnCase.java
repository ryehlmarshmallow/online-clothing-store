package com.store.clothing.domain.entity;

import com.store.clothing.domain.enums.InspectionStatus;
import com.store.clothing.domain.enums.ReturnCaseStatus;
import com.store.clothing.domain.enums.ReturnCaseType;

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
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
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
@Table(name = "return_cases", indexes = {
        @Index(name = "idx_return_status", columnList = "status")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
public class ReturnCase {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @EqualsAndHashCode.Include
    private UUID id;

    @Column(name = "case_code", nullable = false, unique = true, length = 32)
    private String caseCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @Enumerated(EnumType.STRING)
    @Column(name = "case_type", nullable = false, length = 20)
    private ReturnCaseType caseType;

    @Column(name = "reason_code", nullable = false, length = 60)
    private String reasonCode;

    @Column(name = "customer_note", length = 1000)
    private String customerNote;

    @Column(name = "evidence_urls_json", columnDefinition = "TEXT")
    private String evidenceUrlsJson;

    @Enumerated(EnumType.STRING)
    @Column(name = "inspection_status", nullable = false, length = 20)
    @Builder.Default
    private InspectionStatus inspectionStatus = InspectionStatus.PENDING;

    @Column(name = "inspection_note", length = 1000)
    private String inspectionNote;

    @Column(name = "inspected_by")
    private UUID inspectedBy;

    @Column(name = "replacement_variant_id")
    private UUID replacementVariantId;

    @Column(name = "refund_amount_vnd")
    private Long refundAmountVnd;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    private ReturnCaseStatus status = ReturnCaseStatus.OPEN;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

}
