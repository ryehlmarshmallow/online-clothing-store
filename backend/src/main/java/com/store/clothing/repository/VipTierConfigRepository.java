package com.store.clothing.repository;

import com.store.clothing.domain.entity.VipTierConfig;
import com.store.clothing.domain.enums.VipTier;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VipTierConfigRepository extends JpaRepository<VipTierConfig, VipTier> {
    List<VipTierConfig> findAllByOrderByMinSpendVndAsc();
    Optional<VipTierConfig> findByTier(VipTier tier);
}
