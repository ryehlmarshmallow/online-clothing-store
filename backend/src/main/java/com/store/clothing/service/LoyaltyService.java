package com.store.clothing.service;

import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.entity.VipTierConfig;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.repository.VipTierConfigRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class LoyaltyService {

    private final UserRepository userRepository;
    private final VipTierConfigRepository tierRepository;

    @Transactional
    public VipTier recordSpend(UUID userId, long amountVnd) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return null;
        }
        user.setCumulativeSpendVnd(user.getCumulativeSpendVnd() + Math.max(0, amountVnd));
        VipTier tier = resolveTier(user.getCumulativeSpendVnd());
        user.setVipTier(tier);
        userRepository.save(user);
        return tier;
    }

    @Transactional
    public VipTier reverseSpend(UUID userId, long amountVnd) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return null;
        }
        user.setCumulativeSpendVnd(Math.max(0, user.getCumulativeSpendVnd() - Math.max(0, amountVnd)));
        VipTier tier = resolveTier(user.getCumulativeSpendVnd());
        user.setVipTier(tier);
        userRepository.save(user);
        return tier;
    }

    @Transactional(readOnly = true)
    public VipTier resolveTier(long cumulativeSpendVnd) {
        List<VipTierConfig> configs = tierRepository.findAllByOrderByMinSpendVndAsc();
        VipTier tier = VipTier.STANDARD;
        for (VipTierConfig config : configs) {
            if (cumulativeSpendVnd >= config.getMinSpendVnd()) {
                tier = config.getTier();
            }
        }
        return tier;
    }

    @Transactional(readOnly = true)
    public int discountPercentFor(VipTier tier) {
        if (tier == null) {
            return 0;
        }
        return tierRepository.findById(tier).map(VipTierConfig::getDiscountPercent).orElse(0);
    }
}
