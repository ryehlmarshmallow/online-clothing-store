package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.VipTier;

import java.time.Instant;
import java.util.UUID;

public record UserResponse(
        UUID id,
        String email,
        String phone,
        boolean phoneVerified,
        String fullName,
        Role role,
        VipTier vipTier,
        boolean freeTryOnGranted,
        long cumulativeSpendVnd,
        boolean active,
        Instant createdAt
) {
    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getPhone(),
                user.isPhoneVerified(),
                user.getFullName(),
                user.getRole(),
                user.getVipTier(),
                user.isFreeTryOnGranted(),
                user.getCumulativeSpendVnd(),
                user.isActive(),
                user.getCreatedAt()
        );
    }
}
