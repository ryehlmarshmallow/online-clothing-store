package com.store.clothing.adapter.ai;

public class TryOnTimeoutException extends Exception {
    public TryOnTimeoutException(String message) {
        super(message);
    }

    public TryOnTimeoutException(String message, Throwable cause) {
        super(message, cause);
    }
}
