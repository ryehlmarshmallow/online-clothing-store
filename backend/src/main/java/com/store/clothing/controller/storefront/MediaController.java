package com.store.clothing.controller.storefront;

import com.store.clothing.service.MediaService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.util.concurrent.TimeUnit;

@RestController
@RequiredArgsConstructor
public class MediaController {

    private final MediaService mediaService;

    @GetMapping("/api/v1/media/public/{*key}")
    public ResponseEntity<byte[]> publicMedia(@PathVariable("key") String key) {
        byte[] bytes = mediaService.getPublicObject(key);
        String storageKey = mediaService.normalizePublicKey(key);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(86400, TimeUnit.SECONDS).cachePublic())
                .contentType(MediaType.parseMediaType(mediaService.contentType(storageKey)))
                .header("X-Content-Type-Options", "nosniff")
                .body(bytes);
    }
}
