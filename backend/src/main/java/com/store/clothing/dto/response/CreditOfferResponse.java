package com.store.clothing.dto.response;

import com.store.clothing.domain.entity.CreditOffer;
import com.store.clothing.domain.enums.CreditOfferType;

import java.util.UUID;

public record CreditOfferResponse(
        UUID id,
        String code,
        String name,
        CreditOfferType offerType,
        int credits,
        long priceVnd,
        int validityDays,
        boolean active,
        long pricePerCreditVnd
) {
    public static CreditOfferResponse from(CreditOffer offer) {
        long perCredit = offer.getCredits() == 0 ? 0 : offer.getPriceVnd() / offer.getCredits();
        return new CreditOfferResponse(
                offer.getId(),
                offer.getCode(),
                offer.getName(),
                offer.getOfferType(),
                offer.getCredits(),
                offer.getPriceVnd(),
                offer.getValidityDays(),
                offer.isActive(),
                perCredit
        );
    }
}
