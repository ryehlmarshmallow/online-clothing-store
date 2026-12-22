package com.store.clothing.adapter.ai;

public interface AiTryOnAdapter {

    String providerName();

    TryOnResult generate(TryOnRequest request) throws TryOnProviderException, TryOnTimeoutException;
}
