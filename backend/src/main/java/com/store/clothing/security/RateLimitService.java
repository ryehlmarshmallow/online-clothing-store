package com.store.clothing.security;

import com.store.clothing.common.RateLimitException;

import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class RateLimitService {

    private static final Duration MAX_BUCKET_AGE = Duration.ofHours(24);
    private static final int CLEANUP_INTERVAL_CHECKS = 256;
    private static final int MAX_TRACKED_KEYS = 10_000;

    private final Map<String, Deque<Instant>> buckets = new ConcurrentHashMap<>();
    private final AtomicLong checksSinceCleanup = new AtomicLong();

    public void check(String key, int limit, Duration window) {
        maybePurgeStale();
        Instant cutoff = Instant.now().minus(window);
        Deque<Instant> bucket = buckets.computeIfAbsent(key, ignored -> new ArrayDeque<>());
        synchronized (bucket) {
            while (!bucket.isEmpty() && bucket.peekFirst().isBefore(cutoff)) {
                bucket.pollFirst();
            }
            if (bucket.size() >= limit) {
                throw new RateLimitException("Too many requests. Please wait a few minutes and try again.");
            }
            bucket.addLast(Instant.now());
        }
    }

    public int remaining(String key, int limit, Duration window) {
        Instant cutoff = Instant.now().minus(window);
        Deque<Instant> bucket = buckets.get(key);
        if (bucket == null) {
            return limit;
        }
        synchronized (bucket) {
            while (!bucket.isEmpty() && bucket.peekFirst().isBefore(cutoff)) {
                bucket.pollFirst();
            }
            return Math.max(0, limit - bucket.size());
        }
    }

    private void maybePurgeStale() {
        if (checksSinceCleanup.incrementAndGet() % CLEANUP_INTERVAL_CHECKS == 0
                || buckets.size() > MAX_TRACKED_KEYS) {
            purgeStale(MAX_BUCKET_AGE);
        }
    }

    /**
     * Best-effort removal of buckets whose newest recorded request is older than {@code maxAge}.
     * Keeps the in-memory limiter bounded without changing the sliding-window semantics.
     */
    void purgeStale(Duration maxAge) {
        Instant cutoff = Instant.now().minus(maxAge);
        buckets.forEach((key, bucket) -> {
            boolean stale;
            synchronized (bucket) {
                while (!bucket.isEmpty() && bucket.peekFirst().isBefore(cutoff)) {
                    bucket.pollFirst();
                }
                stale = bucket.isEmpty();
            }
            if (stale) {
                buckets.computeIfPresent(key, (ignored, current) -> {
                    synchronized (current) {
                        return current.isEmpty() ? null : current;
                    }
                });
            }
        });
    }

    int trackedKeys() {
        return buckets.size();
    }
}
