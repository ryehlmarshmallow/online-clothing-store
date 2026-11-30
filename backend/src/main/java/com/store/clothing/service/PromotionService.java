package com.store.clothing.service;

import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.ConflictException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.domain.entity.ApprovalRequest;
import com.store.clothing.domain.entity.Promotion;
import com.store.clothing.domain.entity.VipTierConfig;
import com.store.clothing.domain.enums.ApprovalStatus;
import com.store.clothing.domain.enums.ApprovalType;
import com.store.clothing.domain.enums.PromotionStatus;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.dto.request.PromotionRequest;
import com.store.clothing.dto.request.VipTierUpdateRequest;
import com.store.clothing.dto.response.PromotionResponse;
import com.store.clothing.dto.response.VipTierResponse;
import com.store.clothing.repository.ApprovalRequestRepository;
import com.store.clothing.repository.PromotionRepository;
import com.store.clothing.repository.VipTierConfigRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PromotionService {

    private final PromotionRepository promotionRepository;
    private final ApprovalRequestRepository approvalRepository;
    private final VipTierConfigRepository tierRepository;

    @Transactional(readOnly = true)
    public List<PromotionResponse> list() {
        return promotionRepository.findAllByOrderByCreatedAtDesc().stream().map(PromotionResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<PromotionResponse> active() {
        Instant now = Instant.now();
        return promotionRepository.findByStatus(PromotionStatus.ACTIVE).stream()
                .filter(promotion -> !promotion.getStartsAt().isAfter(now) && !promotion.getEndsAt().isBefore(now))
                .map(PromotionResponse::from).toList();
    }

    @Transactional
    public PromotionResponse create(PromotionRequest request, Role actorRole, UUID actorId) {
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new BadRequestException("Promotion end time must be after start time");
        }
        if (promotionRepository.findByCodeIgnoreCase(request.code().trim()).isPresent()) {
            throw new ConflictException("PROMOTION_CODE_EXISTS", "A promotion with this code already exists");
        }
        Promotion promotion = new Promotion();
        promotion.setCode(request.code().trim().toUpperCase());
        promotion.setName(request.name().trim());
        promotion.setDiscountPercent(request.discountPercent());
        promotion.setStartsAt(request.startsAt());
        promotion.setEndsAt(request.endsAt());
        boolean canActivate = actorRole == Role.MANAGER || actorRole == Role.ADMIN;
        promotion.setStatus(canActivate ? PromotionStatus.ACTIVE : PromotionStatus.PENDING_APPROVAL);
        promotion = promotionRepository.save(promotion);
        if (canActivate) {
            deactivateOthers(promotion.getId());
        } else {
            ApprovalRequest approval = new ApprovalRequest();
            approval.setRequestType(ApprovalType.PROMOTION_ACTIVATION);
            approval.setTargetEntity("PROMOTION");
            approval.setTargetId(promotion.getId());
            approval.setPayloadJson("{\"promotionId\":\"" + promotion.getId() + "\",\"code\":\""
                    + promotion.getCode() + "\"}");
            approval.setJustification("Activate promotion " + promotion.getCode());
            approval.setRequestedBy(actorId);
            approval.setStatus(ApprovalStatus.PENDING);
            approval.setCreatedAt(Instant.now());
            approvalRepository.save(approval);
        }
        return PromotionResponse.from(promotion);
    }

    @Transactional
    public void activate(UUID promotionId) {
        Promotion promotion = promotionRepository.findById(promotionId)
                .orElseThrow(() -> new NotFoundException("Promotion not found"));
        deactivateOthers(promotion.getId());
        promotion.setStatus(PromotionStatus.ACTIVE);
        promotionRepository.save(promotion);
    }

    @Transactional(readOnly = true)
    public List<VipTierResponse> vipTiers() {
        return tierRepository.findAllByOrderByMinSpendVndAsc().stream().map(VipTierResponse::from).toList();
    }

    @Transactional
    public List<VipTierResponse> updateVipTiers(List<VipTierUpdateRequest> requests) {
        for (VipTierUpdateRequest request : requests) {
            VipTierConfig config = tierRepository.findById(request.tier())
                    .orElseGet(() -> {
                        VipTierConfig created = new VipTierConfig();
                        created.setTier(request.tier());
                        return created;
                    });
            config.setMinSpendVnd(request.minSpendVnd());
            config.setDiscountPercent(request.discountPercent());
            tierRepository.save(config);
        }
        return vipTiers();
    }

    private void deactivateOthers(UUID keepId) {
        promotionRepository.findByStatus(PromotionStatus.ACTIVE).stream()
                .filter(p -> !p.getId().equals(keepId))
                .forEach(p -> {
                    p.setStatus(PromotionStatus.INACTIVE);
                    promotionRepository.save(p);
                });
    }
}
