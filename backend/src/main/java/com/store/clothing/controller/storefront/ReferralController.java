package com.store.clothing.controller.storefront;

import com.store.clothing.dto.request.ReferralTrackRequest;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/referrals")
public class ReferralController {

    @PostMapping("/track")
    public ResponseEntity<Map<String, Object>> track(@Valid @RequestBody ReferralTrackRequest request) {
        return ResponseEntity.ok(Map.of(
                "tracked", true,
                "sessionId", request.sessionId(),
                "utmSource", request.utmSource() == null ? "" : request.utmSource(),
                "utmCampaign", request.utmCampaign() == null ? "" : request.utmCampaign()
        ));
    }
}
