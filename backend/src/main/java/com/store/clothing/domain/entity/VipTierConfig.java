package com.store.clothing.domain.entity;

import com.store.clothing.domain.enums.VipTier;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "vip_tier_configs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
public class VipTierConfig {

    @Id
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    @EqualsAndHashCode.Include
    private VipTier tier;

    @Column(name = "min_spend_vnd", nullable = false)
    private long minSpendVnd;

    @Column(name = "discount_percent", nullable = false)
    private int discountPercent;

}
