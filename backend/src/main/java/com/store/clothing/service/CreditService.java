package com.store.clothing.service;

import com.store.clothing.common.NotFoundException;
import com.store.clothing.domain.entity.CreditLedgerEntry;
import com.store.clothing.domain.entity.CreditOffer;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.LedgerEntryType;
import com.store.clothing.dto.response.CreditBalanceResponse;
import com.store.clothing.dto.response.CreditLedgerResponse;
import com.store.clothing.dto.response.CreditOfferResponse;
import com.store.clothing.repository.CreditLedgerRepository;
import com.store.clothing.repository.CreditOfferRepository;
import com.store.clothing.repository.UserRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CreditService {

    private static final int FREE_TRY_ONS = 3;

    private final CreditLedgerRepository ledgerRepository;
    private final CreditOfferRepository offerRepository;
    private final UserRepository userRepository;
    private final EntityManager entityManager;

    @Transactional(readOnly = true)
    public int balance(UUID userId) {
        long sum = ledgerRepository.sumActiveCredits(userId, Instant.now());
        return (int) Math.max(0, sum);
    }

    @Transactional
    public int grantFreeTryOns(User user) {
        String idempotencyKey = "FREE_TRYON:" + user.getPhone();
        if (ledgerRepository.existsByIdempotencyKey(idempotencyKey)) {
            if (!user.isFreeTryOnGranted()) {
                user.setFreeTryOnGranted(true);
                userRepository.save(user);
            }
            return 0;
        }
        CreditLedgerEntry entry = new CreditLedgerEntry();
        entry.setUserId(user.getId());
        entry.setEntryType(LedgerEntryType.GRANT_FREE);
        entry.setCreditsDelta(FREE_TRY_ONS);
        entry.setExpiresAt(null);
        entry.setIdempotencyKey(idempotencyKey);
        entry.setReferenceId(user.getPhone());
        entry.setNote("3 free virtual try-ons for verified phone number");
        ledgerRepository.save(entry);
        user.setFreeTryOnGranted(true);
        userRepository.save(user);
        return FREE_TRY_ONS;
    }

    @Transactional(readOnly = true)
    public List<CreditOfferResponse> offers() {
        return offerRepository.findByActiveTrueOrderByPriceVndAsc().stream()
                .map(CreditOfferResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public CreditBalanceResponse balanceDetails(UUID userId) {
        Instant now = Instant.now();
        List<CreditLedgerEntry> entries = ledgerRepository.findByUserIdOrderByCreatedAtDesc(userId);
        Instant monthStart = ZonedDateTime.now(ZoneOffset.UTC).withDayOfMonth(1).toLocalDate()
                .atStartOfDay().toInstant(ZoneOffset.UTC);
        int consumed = (int) ledgerRepository.sumConsumedBetween(userId, monthStart, now);
        int freeGranted = entries.stream()
                .filter(e -> e.getEntryType() == LedgerEntryType.GRANT_FREE)
                .mapToInt(CreditLedgerEntry::getCreditsDelta).sum();
        return new CreditBalanceResponse(
                balance(userId),
                freeGranted,
                Math.abs(consumed),
                entries.stream().limit(30).map(CreditLedgerResponse::from).toList()
        );
    }

    @Transactional
    public CreditLedgerEntry consumeTryOn(UUID userId, UUID sessionId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("User not found"));
        entityManager.lock(user, LockModeType.PESSIMISTIC_WRITE);

        String key = "TRYON_CONSUME:" + sessionId;
        if (ledgerRepository.existsByIdempotencyKey(key)) {
            return ledgerRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                    .filter(e -> key.equals(e.getIdempotencyKey())).findFirst().orElse(null);
        }
        if (balance(user.getId()) < 1) {
            return null;
        }
        Optional<CreditLot> lot = selectActiveLot(userId, Instant.now());
        if (lot.isEmpty()) {
            return null;
        }
        CreditLedgerEntry entry = new CreditLedgerEntry();
        entry.setUserId(userId);
        entry.setEntryType(LedgerEntryType.CONSUME_TRYON);
        entry.setCreditsDelta(-1);
        entry.setExpiresAt(lot.get().expiresAt());
        entry.setIdempotencyKey(key);
        entry.setReferenceId(sessionId.toString());
        entry.setNote("Virtual try-on generation");
        return ledgerRepository.save(entry);
    }

    /**
     * Picks the oldest-expiring credit lot that still has credits left (null expiry = never expires,
     * considered last). A lot is every ledger row sharing the same {@code expiresAt}; the negative
     * consumption rows already attributed to that expiry are netted against its grants. Expired lots
     * are skipped because {@link CreditLedgerRepository#sumActiveCredits} ignores them entirely.
     */
    private Optional<CreditLot> selectActiveLot(UUID userId, Instant now) {
        Map<Instant, Long> remainingByExpiry = new HashMap<>();
        for (CreditLedgerEntry entry : ledgerRepository.findByUserIdOrderByCreatedAtDesc(userId)) {
            if (entry.getExpiresAt() != null && !entry.getExpiresAt().isAfter(now)) {
                continue;
            }
            remainingByExpiry.merge(entry.getExpiresAt(), (long) entry.getCreditsDelta(), Long::sum);
        }
        Comparator<Instant> expiryOrder = Comparator.nullsLast(Comparator.naturalOrder());
        return remainingByExpiry.entrySet().stream()
                .filter(lot -> lot.getValue() > 0)
                .sorted(Map.Entry.comparingByKey(expiryOrder))
                .map(lot -> new CreditLot(lot.getKey()))
                .findFirst();
    }

    private record CreditLot(Instant expiresAt) {
    }

    @Transactional
    public void grantPurchasedCredits(UUID userId, CreditOffer offer, UUID transactionId) {
        String key = "PAYMENT:" + transactionId;
        if (ledgerRepository.existsByIdempotencyKey(key)) {
            return;
        }
        CreditLedgerEntry entry = new CreditLedgerEntry();
        entry.setUserId(userId);
        entry.setEntryType(offer.getOfferType() == com.store.clothing.domain.enums.CreditOfferType.SUBSCRIPTION
                ? LedgerEntryType.PURCHASE_MONTHLY : LedgerEntryType.PURCHASE_PACK);
        entry.setCreditsDelta(offer.getCredits());
        entry.setExpiresAt(Instant.now().plusSeconds((long) offer.getValidityDays() * 86400));
        entry.setIdempotencyKey(key);
        entry.setReferenceId(offer.getCode());
        entry.setNote("Credit purchase: " + offer.getName());
        ledgerRepository.save(entry);
    }

    @Transactional
    public CreditLedgerEntry adjust(UUID userId, int delta, UUID performedBy, String justification) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("User not found"));
        CreditLedgerEntry entry = new CreditLedgerEntry();
        entry.setUserId(user.getId());
        entry.setEntryType(LedgerEntryType.MANAGER_ADJUSTMENT);
        entry.setCreditsDelta(delta);
        entry.setExpiresAt(null);
        entry.setIdempotencyKey("ADJUST:" + UUID.randomUUID());
        entry.setReferenceId(performedBy == null ? null : performedBy.toString());
        entry.setNote(justification);
        return ledgerRepository.save(entry);
    }
}
