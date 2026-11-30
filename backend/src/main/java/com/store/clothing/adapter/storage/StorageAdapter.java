package com.store.clothing.adapter.storage;

public interface StorageAdapter {

    void putObject(String key, byte[] bytes, String contentType);

    byte[] getObject(String key);

    void deleteObject(String key);

    boolean exists(String key);

    String providerName();
}
