package com.store.clothing.adapter.storage;

import com.store.clothing.common.NotFoundException;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Profile("test")
public class InMemoryStorageAdapter implements StorageAdapter {

    private final Map<String, byte[]> objects = new ConcurrentHashMap<>();

    @Override
    public void putObject(String key, byte[] bytes, String contentType) {
        objects.put(key, bytes.clone());
    }

    @Override
    public byte[] getObject(String key) {
        byte[] value = objects.get(key);
        if (value == null) {
            throw new NotFoundException("Media object not found");
        }
        return value.clone();
    }

    @Override
    public void deleteObject(String key) {
        objects.remove(key);
    }

    @Override
    public boolean exists(String key) {
        return objects.containsKey(key);
    }

    @Override
    public String providerName() {
        return "memory";
    }
}
