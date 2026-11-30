package com.store.clothing.repository;

import com.store.clothing.domain.entity.CreditOffer;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CreditOfferRepository extends JpaRepository<CreditOffer, UUID> {
    Optional<CreditOffer> findByCode(String code);
    List<CreditOffer> findByActiveTrueOrderByPriceVndAsc();
}
