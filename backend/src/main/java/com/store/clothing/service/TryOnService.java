package com.store.clothing.service;

import com.store.clothing.adapter.ai.AiTryOnAdapter;
import com.store.clothing.adapter.ai.TryOnProviderException;
import com.store.clothing.adapter.ai.TryOnRequest;
import com.store.clothing.adapter.ai.TryOnResult;
import com.store.clothing.adapter.ai.TryOnTimeoutException;
import com.store.clothing.adapter.storage.StorageAdapter;
import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.NotFoundException;
import com.store.clothing.config.AiProperties;
import com.store.clothing.domain.entity.ConsentRecord;
import com.store.clothing.domain.entity.CreditLedgerEntry;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.TryOnSession;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.TryOnStatus;
import com.store.clothing.dto.request.ConsentRequest;
import com.store.clothing.dto.response.ConsentResponse;
import com.store.clothing.dto.response.TryOnResponse;
import com.store.clothing.repository.ConsentRecordRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.TryOnSessionRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.security.RateLimitService;

import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

@Service
@Slf4j
public class TryOnService {

    private static final String CONSENT_PURPOSE = "VIRTUAL_TRY_ON";
    private static final String POLICY_VERSION = "v1.0";
    private static final int MAX_BYTES = 8 * 1024 * 1024;
    private static final int MAX_ERROR_MESSAGE_LENGTH = 500;
    private static final int LEGACY_DEFAULT_TIMEOUT_SECONDS = 45;
    private static final String STALE_SESSION_MESSAGE =
            "The try-on request did not finish within the provider deadline and was closed without charging a credit.";
    private static final String GENERIC_FAILURE_MESSAGE =
            "The try-on request failed. No credit was charged.";

    private final StorageAdapter storageAdapter;
    private final AiTryOnAdapter aiTryOnAdapter;
    private final TryOnSessionRepository sessionRepository;
    private final ConsentRecordRepository consentRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final CreditService creditService;
    private final RateLimitService rateLimitService;
    private final SystemConfigService configService;
    private final AiProperties aiProperties;
    private final TransactionTemplate transactionTemplate;
    private final TransactionTemplate requiresNewTransactionTemplate;

    /**
     * Bean-scoped virtual-thread executor. Initialised inline so it stays out of the
     * constructor, and shut down with the Spring context instead of being closed per request.
     */
    private final ExecutorService tryOnExecutor =
            Executors.newThreadPerTaskExecutor(Thread.ofVirtual().name("tryon-", 0).factory());

    public TryOnService(StorageAdapter storageAdapter,
                        AiTryOnAdapter aiTryOnAdapter,
                        TryOnSessionRepository sessionRepository,
                        ConsentRecordRepository consentRepository,
                        ProductRepository productRepository,
                        UserRepository userRepository,
                        CreditService creditService,
                        RateLimitService rateLimitService,
                        SystemConfigService configService,
                        AiProperties aiProperties,
                        PlatformTransactionManager transactionManager) {
        this.storageAdapter = storageAdapter;
        this.aiTryOnAdapter = aiTryOnAdapter;
        this.sessionRepository = sessionRepository;
        this.consentRepository = consentRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.creditService = creditService;
        this.rateLimitService = rateLimitService;
        this.configService = configService;
        this.aiProperties = aiProperties;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTransactionTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTransactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @PreDestroy
    void shutdownTryOnExecutor() {
        tryOnExecutor.shutdownNow();
    }

    @Transactional(readOnly = true)
    public Optional<ConsentResponse> activeConsent(UUID userId) {
        return consentRepository.findFirstByUserIdAndWithdrawnAtIsNullOrderByConsentedAtDesc(userId)
                .map(ConsentResponse::from);
    }

    @Transactional
    public ConsentResponse giveConsent(UUID userId, ConsentRequest request) {
        if (!request.disclaimerAccepted()) {
            throw new BadRequestException("DISCLAIMER_REQUIRED",
                    "You must accept the AI fit disclaimer before uploading a portrait");
        }
        consentRepository.findFirstByUserIdAndWithdrawnAtIsNullOrderByConsentedAtDesc(userId)
                .ifPresent(existing -> {
                    existing.setWithdrawnAt(Instant.now());
                    consentRepository.save(existing);
                });
        ConsentRecord record = new ConsentRecord();
        record.setUserId(userId);
        record.setPolicyVersion(request.policyVersion().isBlank() ? POLICY_VERSION : request.policyVersion());
        record.setPurpose(request.purpose() == null || request.purpose().isBlank()
                ? CONSENT_PURPOSE : request.purpose());
        record.setConsentedAt(Instant.now());
        return ConsentResponse.from(consentRepository.save(record));
    }

    @Transactional
    public ConsentResponse withdrawConsent(UUID userId) {
        List<ConsentRecord> records = consentRepository.findByUserId(userId);
        Instant now = Instant.now();
        ConsentRecord last = null;
        for (ConsentRecord record : records) {
            if (record.getWithdrawnAt() == null) {
                record.setWithdrawnAt(now);
                consentRepository.save(record);
            }
            last = record;
        }
        purgeAllUserImages(userId);
        if (last == null) {
            throw new NotFoundException("No consent record found");
        }
        return ConsentResponse.from(last);
    }

    private void purgeAllUserImages(UUID userId) {
        for (TryOnSession session : sessionRepository.findByUserIdAndInputStorageKeyIsNotNull(userId)) {
            purgeSessionObjects(session);
        }
        for (TryOnSession session : sessionRepository.findByUserIdOrderByCreatedAtDesc(userId)) {
            if (session.getOutputStorageKey() != null) {
                purgeSessionObjects(session);
            }
        }
    }

    private void purgeSessionObjects(TryOnSession session) {
        if (session.getInputStorageKey() != null) {
            storageAdapter.deleteObject(session.getInputStorageKey());
            session.setInputStorageKey(null);
        }
        if (session.getOutputStorageKey() != null) {
            storageAdapter.deleteObject(session.getOutputStorageKey());
            session.setOutputStorageKey(null);
        }
        session.setStatus(TryOnStatus.DELETED);
        sessionRepository.save(session);
    }

    /**
     * Runs the try-on pipeline in three explicit transaction phases:
     * a short validation/session-creation transaction, a no-transaction inference call, and a
     * short finalization transaction. This keeps the {@code PROCESSING} row visible to the stale
     * sweeper and prevents provider or credit failures from rolling back already-committed work.
     */
    public TryOnResponse generate(UUID userId, UUID productId, MultipartFile portrait) {
        PreparedTryOn prepared = transactionTemplate.execute(ignored -> prepareSession(userId, productId, portrait));
        if (prepared == null) {
            throw new IllegalStateException("Could not prepare the try-on session");
        }

        try {
            storageAdapter.putObject(prepared.inputStorageKey(), prepared.portraitBytes(),
                    prepared.inputContentType());
        } catch (RuntimeException ex) {
            log.warn("Could not store the portrait for try-on session {}: {}",
                    prepared.sessionId(), ex.getMessage());
            markInputStorageFailure(prepared.sessionId());
            throw new BadRequestException("STORAGE_ERROR", "Could not store the uploaded portrait");
        }

        byte[] garmentBytes = loadGarmentBytes(prepared.garmentStorageKey());
        TryOnRequest aiRequest = new TryOnRequest(
                userId,
                prepared.sessionId(),
                prepared.productName(),
                prepared.garmentCategory(),
                prepared.garmentColorHex(),
                prepared.portraitBytes(),
                prepared.portraitFilename(),
                garmentBytes,
                prepared.timeoutSeconds());

        TryOnResult result;
        // Never close the executor per request: ExecutorService.close() waits for running tasks and
        // would defeat the deadline. Cancelling the Future interrupts the virtual thread instead.
        Future<TryOnResult> future = tryOnExecutor.submit(() -> aiTryOnAdapter.generate(aiRequest));
        try {
            result = future.get(prepared.timeoutSeconds(), TimeUnit.SECONDS);
        } catch (TimeoutException ex) {
            return markFailed(prepared.sessionId(), TryOnStatus.TIMEOUT,
                    "The AI provider timed out after " + prepared.timeoutSeconds()
                            + " seconds. No credit was charged.");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return markFailed(prepared.sessionId(), TryOnStatus.TIMEOUT,
                    "The try-on request was interrupted. No credit was charged.");
        } catch (ExecutionException ex) {
            Throwable cause = ex.getCause();
            if (cause instanceof TryOnTimeoutException) {
                return markFailed(prepared.sessionId(), TryOnStatus.TIMEOUT,
                        messageOr(cause, "The AI provider timed out. No credit was charged."));
            }
            if (cause instanceof TryOnProviderException) {
                return markFailed(prepared.sessionId(), TryOnStatus.FAILED,
                        messageOr(cause, "The AI provider failed. No credit was charged."));
            }
            log.warn("Unexpected try-on provider failure for session {}: {}",
                    prepared.sessionId(), cause == null ? "unknown" : cause.toString());
            return markFailed(prepared.sessionId(), TryOnStatus.FAILED,
                    "The AI provider failed. No credit was charged.");
        } finally {
            future.cancel(true);
        }

        if (result.imageBytes() == null || result.imageBytes().length == 0) {
            return markFailed(prepared.sessionId(), TryOnStatus.FAILED,
                    "The AI provider returned an empty preview. No credit was charged.");
        }

        String outputContentType = normalizedImageContentType(result.contentType(), null);
        String outputKey = "private/tryon/" + userId + "/" + prepared.sessionId() + "/output"
                + extensionFor(outputContentType);
        try {
            storageAdapter.putObject(outputKey, result.imageBytes(), outputContentType);
        } catch (RuntimeException ex) {
            log.warn("Could not store the generated preview for try-on session {}: {}",
                    prepared.sessionId(), ex.getMessage());
            return markFailed(prepared.sessionId(), TryOnStatus.FAILED,
                    "Could not store the generated preview. No credit was charged.");
        }

        int estimatedCostVnd = Math.max(0, result.estimatedCostVnd());
        TryOnResponse response;
        try {
            // The charge and the SUCCEEDED transition share one isolated transaction: if the
            // session update fails, the credit consumption rolls back with it instead of leaving
            // a charged ledger row behind a PROCESSING/FAILED session.
            response = requiresNewTransactionTemplate.execute(ignored -> {
                CreditLedgerEntry ledger = creditService.consumeTryOn(userId, prepared.sessionId());
                if (ledger == null) {
                    return null;
                }
                TryOnSession session = sessionRepository.findById(prepared.sessionId())
                        .orElseThrow(() -> new NotFoundException("Try-on session not found"));
                session.setOutputStorageKey(outputKey);
                session.setOutputExpiresAt(Instant.now().plus(Duration.ofDays(7)));
                session.setStatus(TryOnStatus.SUCCEEDED);
                session.setProviderName(result.providerName());
                session.setLatencyMs(result.latencyMs());
                session.setEstimatedCostVnd(estimatedCostVnd);
                session.setCreditLedgerId(ledger.getId());
                session.setErrorMessage(null);
                sessionRepository.save(session);
                return toResponse(session);
            });
        } catch (RuntimeException ex) {
            log.warn("Could not charge a try-on credit for session {}: {}",
                    prepared.sessionId(), ex.getMessage());
            response = null;
        }
        if (response == null) {
            deleteOutputQuietly(outputKey);
            return markFailed(prepared.sessionId(), TryOnStatus.FAILED,
                    "Credit could not be charged. No credit was deducted.");
        }
        return response;
    }

    private PreparedTryOn prepareSession(UUID userId, UUID productId, MultipartFile portrait) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("User not found"));
        if (!user.isPhoneVerified()) {
            throw new BadRequestException("PHONE_NOT_VERIFIED",
                    "Verify your phone number before generating a virtual try-on");
        }
        ConsentRecord consent = consentRepository.findFirstByUserIdAndWithdrawnAtIsNullOrderByConsentedAtDesc(userId)
                .orElseThrow(() -> new BadRequestException("CONSENT_REQUIRED",
                        "Provide privacy consent and accept the AI fit disclaimer first"));
        if (consent.getPurpose() == null || !consent.getPurpose().contains("TRY_ON")) {
            throw new BadRequestException("CONSENT_SCOPE", "The active consent does not cover virtual try-on");
        }
        rateLimitService.check("tryon:user:" + userId, 10, Duration.ofHours(1));
        if (creditService.balance(userId) < 1) {
            throw new BadRequestException("NO_CREDITS", "You need at least 1 try-on credit");
        }
        ZoneId vietnam = ZoneId.of("Asia/Ho_Chi_Minh");
        Instant monthStart = ZonedDateTime.now(vietnam).withDayOfMonth(1).toLocalDate()
                .atStartOfDay(vietnam).toInstant();
        long monthlyCost = sessionRepository.sumEstimatedCost(monthStart, Instant.now());
        long monthlyCap = configService.getInt("ai_monthly_spend_cap_vnd", 5_000_000);
        if (monthlyCap > 0 && monthlyCost >= monthlyCap) {
            throw new BadRequestException("AI_SPEND_CAP_REACHED",
                    "The monthly AI spend guardrail has been reached. Try again after the cap is reviewed.");
        }
        Product product = productRepository.findById(productId)
                .filter(p -> p.getStatus() == ProductStatus.ACTIVE)
                .orElseThrow(() -> new NotFoundException("Product not found"));
        validateFile(portrait);
        if (portrait.getSize() > MAX_BYTES) {
            throw new BadRequestException("FILE_TOO_LARGE", "Portrait must be 8MB or smaller");
        }
        byte[] portraitBytes;
        try {
            portraitBytes = portrait.getBytes();
        } catch (IOException ex) {
            throw new BadRequestException("INVALID_FILE", "Could not read the uploaded portrait");
        }
        if (portraitBytes.length == 0) {
            throw new BadRequestException("INVALID_FILE", "The uploaded portrait is empty");
        }

        String inputContentType = normalizedImageContentType(portrait.getContentType(),
                portrait.getOriginalFilename());
        TryOnSession session = new TryOnSession();
        session.setUserId(userId);
        session.setProduct(product);
        session.setConsentId(consent.getId());
        session.setStatus(TryOnStatus.PROCESSING);
        session.setEstimatedCostVnd(0);
        session.setCreatedAt(Instant.now());
        session = sessionRepository.save(session);

        String inputKey = "private/tryon/" + userId + "/" + session.getId() + "/input"
                + extensionFor(inputContentType);
        session.setInputStorageKey(inputKey);
        session.setInputExpiresAt(Instant.now().plus(Duration.ofHours(24)));
        sessionRepository.save(session);

        String garmentColorHex = product.getVariants().isEmpty()
                ? "#8A8A8A"
                : product.getVariants().getFirst().getColorHex();
        int timeoutSeconds = effectiveTimeoutSeconds();

        return new PreparedTryOn(
                session.getId(),
                inputKey,
                portraitBytes,
                inputContentType,
                portrait.getOriginalFilename(),
                product.getName(),
                product.getCategory(),
                garmentColorHex,
                product.getGarmentTryOnKey(),
                timeoutSeconds);
    }

    private byte[] loadGarmentBytes(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return null;
        }
        try {
            return storageAdapter.getObject(storageKey);
        } catch (RuntimeException ex) {
            log.debug("Could not load the garment image {}: {}", storageKey, ex.getMessage());
            return null;
        }
    }

    private TryOnResponse markFailed(UUID sessionId, TryOnStatus status, String message) {
        TryOnResponse response = transactionTemplate.execute(ignored -> {
            TryOnSession session = sessionRepository.findById(sessionId).orElse(null);
            if (session == null) {
                return null;
            }
            session.setStatus(status);
            session.setErrorMessage(truncate(message, GENERIC_FAILURE_MESSAGE));
            session.setEstimatedCostVnd(0);
            sessionRepository.save(session);
            return toResponse(session);
        });
        if (response == null) {
            throw new NotFoundException("Try-on session not found");
        }
        return response;
    }

    /**
     * Marks a session FAILED after its portrait upload failed and clears the committed input
     * pointer so history does not advertise a private object that was never stored.
     */
    private void markInputStorageFailure(UUID sessionId) {
        transactionTemplate.executeWithoutResult(ignored -> {
            TryOnSession session = sessionRepository.findById(sessionId).orElse(null);
            if (session == null) {
                return;
            }
            session.setStatus(TryOnStatus.FAILED);
            session.setInputStorageKey(null);
            session.setInputExpiresAt(null);
            session.setEstimatedCostVnd(0);
            session.setErrorMessage(truncate(
                    "Could not store the portrait image. No credit was charged.", GENERIC_FAILURE_MESSAGE));
            sessionRepository.save(session);
        });
    }

    private void deleteOutputQuietly(String outputKey) {
        try {
            storageAdapter.deleteObject(outputKey);
        } catch (RuntimeException ex) {
            log.warn("Could not delete the uncharged try-on preview {}: {}", outputKey, ex.getMessage());
        }
    }

    private String messageOr(Throwable cause, String fallback) {
        return cause.getMessage() == null || cause.getMessage().isBlank() ? fallback : cause.getMessage();
    }

    private String truncate(String message, String fallback) {
        String value = message == null || message.isBlank() ? fallback : message.trim();
        if (value.length() <= MAX_ERROR_MESSAGE_LENGTH) {
            return value;
        }
        int end = MAX_ERROR_MESSAGE_LENGTH - 3;
        if (Character.isHighSurrogate(value.charAt(end - 1))) {
            end--;
        }
        return value.substring(0, end) + "...";
    }

    /**
     * Marks committed {@code PROCESSING} rows older than the configured provider deadline (plus
     * a one-minute grace period) as {@code FAILED} without charging a credit. Scheduled retention
     * and the startup recovery sweep both call this.
     */
    public int reconcileStaleProcessingSessions() {
        int timeoutSeconds = effectiveTimeoutSeconds();
        Instant cutoff = Instant.now().minusSeconds(timeoutSeconds + 60L);
        Integer reconciled = transactionTemplate.execute(ignored -> {
            List<TryOnSession> stale = sessionRepository
                    .findByStatusAndCreatedAtBefore(TryOnStatus.PROCESSING, cutoff);
            for (TryOnSession session : stale) {
                session.setStatus(TryOnStatus.FAILED);
                session.setErrorMessage(truncate(STALE_SESSION_MESSAGE, STALE_SESSION_MESSAGE));
                session.setEstimatedCostVnd(0);
            }
            if (!stale.isEmpty()) {
                sessionRepository.saveAll(stale);
            }
            return stale.size();
        });
        return reconciled == null ? 0 : reconciled;
    }

    /**
     * Resolves the DB-configured timeout, upgrading the legacy 45-second seed value when the
     * opt-in sd-cpp provider is active and the application timeout is higher. This keeps an old
     * {@code pg_data} volume from silently sticking to 45s without overriding any later admin
     * value (for example 60s) that is not the legacy default.
     */
    static int resolveTimeoutSeconds(int configuredSeconds, String provider, int appTimeoutSeconds) {
        int configured = Math.max(1, configuredSeconds);
        if (configured == LEGACY_DEFAULT_TIMEOUT_SECONDS
                && "sd-cpp".equalsIgnoreCase(provider)
                && appTimeoutSeconds > LEGACY_DEFAULT_TIMEOUT_SECONDS) {
            return appTimeoutSeconds;
        }
        return configured;
    }

    private int effectiveTimeoutSeconds() {
        return resolveTimeoutSeconds(
                configService.getInt("ai_timeout_seconds", aiProperties.timeoutSeconds()),
                aiProperties.provider(),
                aiProperties.timeoutSeconds());
    }

    @EventListener(ApplicationReadyEvent.class)
    public void recoverInterruptedSessionsOnStartup() {
        int recovered = reconcileStaleProcessingSessions();
        if (recovered > 0) {
            log.warn("Marked {} interrupted PROCESSING try-on sessions as FAILED after startup", recovered);
        }
    }

    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("INVALID_FILE", "Please choose a portrait image");
        }
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase(Locale.ROOT);
        boolean allowed = contentType.equals("image/jpeg") || contentType.equals("image/png")
                || contentType.equals("image/webp")
                || name.endsWith(".jpg") || name.endsWith(".jpeg") || name.endsWith(".png") || name.endsWith(".webp");
        if (!allowed) {
            throw new BadRequestException("UNSUPPORTED_IMAGE", "Portrait must be a JPEG, PNG, or WebP image");
        }
    }

    @Transactional(readOnly = true)
    public List<TryOnResponse> history(UUID userId) {
        return sessionRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public ImagePayload image(UUID userId, UUID sessionId, String type) {
        TryOnSession session = sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new NotFoundException("Try-on session not found"));
        String key;
        if ("input".equalsIgnoreCase(type)) {
            key = session.getInputStorageKey();
        } else if ("output".equalsIgnoreCase(type)) {
            key = session.getOutputStorageKey();
        } else {
            throw new BadRequestException("IMAGE_TYPE", "Image type must be input or output");
        }
        if (key == null) {
            throw new NotFoundException("This image has been deleted or expired");
        }
        return new ImagePayload(storageAdapter.getObject(key), imageContentType(key));
    }

    private String normalizedImageContentType(String contentType, String filename) {
        String value = contentType == null ? "" : contentType.toLowerCase(Locale.ROOT);
        if (value.contains("png")) {
            return "image/png";
        }
        if (value.contains("webp")) {
            return "image/webp";
        }
        if (value.contains("jpeg") || value.contains("jpg")) {
            return "image/jpeg";
        }
        String name = filename == null ? "" : filename.toLowerCase(Locale.ROOT);
        if (name.endsWith(".png")) {
            return "image/png";
        }
        if (name.endsWith(".webp")) {
            return "image/webp";
        }
        return "image/jpeg";
    }

    private String extensionFor(String contentType) {
        return switch (contentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
    }

    private String imageContentType(String key) {
        String lower = key.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".png")) {
            return "image/png";
        }
        if (lower.endsWith(".webp")) {
            return "image/webp";
        }
        return "image/jpeg";
    }

    @Transactional
    public TryOnResponse deleteImages(UUID userId, UUID sessionId) {
        TryOnSession session = sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new NotFoundException("Try-on session not found"));
        purgeSessionObjects(session);
        return toResponse(session);
    }

    @Transactional
    public int purgeExpiredInputs() {
        List<TryOnSession> sessions = sessionRepository.findByInputExpiresAtBeforeAndInputStorageKeyIsNotNull(Instant.now());
        for (TryOnSession session : sessions) {
            storageAdapter.deleteObject(session.getInputStorageKey());
            session.setInputStorageKey(null);
            if (session.getOutputStorageKey() == null) {
                session.setStatus(TryOnStatus.DELETED);
            }
            sessionRepository.save(session);
        }
        return sessions.size();
    }

    @Transactional
    public int purgeExpiredOutputs() {
        List<TryOnSession> sessions = sessionRepository.findByOutputExpiresAtBeforeAndOutputStorageKeyIsNotNull(Instant.now());
        for (TryOnSession session : sessions) {
            storageAdapter.deleteObject(session.getOutputStorageKey());
            session.setOutputStorageKey(null);
            if (session.getInputStorageKey() == null) {
                session.setStatus(TryOnStatus.DELETED);
            }
            sessionRepository.save(session);
        }
        return sessions.size();
    }

    private TryOnResponse toResponse(TryOnSession session) {
        Product product = session.getProduct();
        String base = "/api/v1/tryon/sessions/" + session.getId() + "/image?type=";
        return new TryOnResponse(
                session.getId(),
                product == null ? null : product.getId(),
                product == null ? null : product.getName(),
                session.getStatus(),
                session.getProviderName(),
                session.getLatencyMs(),
                session.getEstimatedCostVnd(),
                session.getErrorMessage(),
                session.getInputStorageKey() != null,
                session.getOutputStorageKey() != null,
                session.getInputStorageKey() == null ? null : base + "input",
                session.getOutputStorageKey() == null ? null : base + "output",
                session.getInputExpiresAt(),
                session.getOutputExpiresAt(),
                session.getCreatedAt()
        );
    }

    private record PreparedTryOn(
            UUID sessionId,
            String inputStorageKey,
            byte[] portraitBytes,
            String inputContentType,
            String portraitFilename,
            String productName,
            String garmentCategory,
            String garmentColorHex,
            String garmentStorageKey,
            int timeoutSeconds
    ) {
    }

    public record ImagePayload(byte[] bytes, String contentType) {
    }
}
