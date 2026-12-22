package com.store.clothing.controller.storefront;

import com.store.clothing.dto.response.TryOnResponse;
import com.store.clothing.security.UserPrincipal;
import com.store.clothing.service.TryOnService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tryon")
@RequiredArgsConstructor
public class TryOnController {

    private final TryOnService tryOnService;

    @PostMapping(value = "/generate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<TryOnResponse> generate(@RequestParam UUID productId,
                                                  @RequestParam("file") MultipartFile file,
                                                  @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.accepted().body(tryOnService.generate(principal.id(), productId, file));
    }

    @GetMapping("/history")
    public ResponseEntity<List<TryOnResponse>> history(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(tryOnService.history(principal.id()));
    }

    @GetMapping("/sessions/{id}/image")
    public ResponseEntity<byte[]> image(@PathVariable UUID id,
                                        @RequestParam(defaultValue = "output") String type,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        TryOnService.ImagePayload payload = tryOnService.image(principal.id(), id, type);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore().cachePrivate())
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .header("X-Content-Type-Options", "nosniff")
                .body(payload.bytes());
    }

    @DeleteMapping("/sessions/{id}/images")
    public ResponseEntity<TryOnResponse> delete(@PathVariable UUID id,
                                                @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(tryOnService.deleteImages(principal.id(), id));
    }
}
