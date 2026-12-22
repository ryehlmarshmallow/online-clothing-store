package com.store.clothing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReferralTrackRequest(
        @NotBlank(message = "Session id is required")
        @Size(max = 80)
        String sessionId,

        @Size(max = 80)
        String utmSource,

        @Size(max = 80)
        String utmCampaign,

        @Size(max = 300)
        String landingPath
) {
}
