package com.store.clothing.service;

import com.store.clothing.adapter.storage.StorageAdapter;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class MediaService {

    private final StorageAdapter storageAdapter;

    public byte[] getPublicObject(String requestedKey) {
        String key = normalizePublicKey(requestedKey);
        return storageAdapter.getObject(key);
    }

    public String normalizePublicKey(String requestedKey) {
        if (requestedKey == null) {
            return "public/";
        }
        String key = requestedKey.startsWith("/") ? requestedKey.substring(1) : requestedKey;
        return key.startsWith("public/") ? key : "public/" + key;
    }

    public String contentType(String key) {
        String lower = key == null ? "" : key.toLowerCase();
        if (lower.endsWith(".png")) {
            return "image/png";
        }
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
            return "image/jpeg";
        }
        if (lower.endsWith(".webp")) {
            return "image/webp";
        }
        if (lower.endsWith(".svg")) {
            return "image/svg+xml";
        }
        return "application/octet-stream";
    }
}
