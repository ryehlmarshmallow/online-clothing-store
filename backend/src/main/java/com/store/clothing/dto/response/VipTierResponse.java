package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.VipTierConfig;
import com.store.clothing.domain.enums.VipTier;

public record VipTierResponse(
        VipTier tier,
        long minSpendVnd,
        int discountPercent
) {
    public static VipTierResponse from(VipTierConfig config) {
        return new VipTierResponse(config.getTier(), config.getMinSpendVnd(), config.getDiscountPercent());
    }
}
