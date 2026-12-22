package com.store.clothing.controller.storefront;

import com.store.clothing.dto.request.ConsentRequest;
import com.store.clothing.dto.response.ConsentResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.TryOnService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/privacy")
@RequiredArgsConstructor
public class PrivacyController {

    private final TryOnService tryOnService;

    @GetMapping("/consent")
    public ResponseEntity<ConsentResponse> consent(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(tryOnService.activeConsent(principal.id())
                .orElse(new ConsentResponse(null, null, null, null, null, false)));
    }

    @PostMapping("/consent")
    public ResponseEntity<ConsentResponse> giveConsent(@Valid @RequestBody ConsentRequest request,
                                                       @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(tryOnService.giveConsent(principal.id(), request));
    }

    @PostMapping("/consent/withdraw")
    public ResponseEntity<ConsentResponse> withdraw(@AuthenticationPrincipal UserPrincipal principal) {
        ConsentResponse response = tryOnService.withdrawConsent(principal.id());
        return ResponseEntity.ok(response);
    }
}
