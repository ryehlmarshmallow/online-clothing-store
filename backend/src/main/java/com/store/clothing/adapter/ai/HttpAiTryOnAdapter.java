package com.store.clothing.adapter.ai;

import com.store.clothing.config.AiProperties;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import javax.imageio.ImageIO;

@Service
@ConditionalOnProperty(name = "app.ai.provider", havingValue = "http")
@RequiredArgsConstructor
public class HttpAiTryOnAdapter implements AiTryOnAdapter {

    /** Provider contract: the garment label and the app-side try-on session id. */
    private static final String HEADER_GARMENT_NAME = "X-Garment-Name";
    private static final String HEADER_SESSION_ID = "X-Session-Id";

    private final AiProperties properties;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Override
    public String providerName() {
        return "http-tryon";
    }

    @Override
    public TryOnResult generate(TryOnRequest request) throws TryOnProviderException, TryOnTimeoutException {
        if (properties.endpoint() == null || properties.endpoint().isBlank()) {
            throw new TryOnProviderException("AI_ENDPOINT is not configured");
        }
        long started = System.currentTimeMillis();
        int timeoutSeconds = properties.timeoutSeconds() > 0 ? properties.timeoutSeconds() : 45;
        try {
            HttpRequest httpRequest = HttpRequest.newBuilder(URI.create(properties.endpoint()))
                    .timeout(Duration.ofSeconds(timeoutSeconds))
                    .header("Content-Type", "application/octet-stream")
                    .header(HEADER_GARMENT_NAME, request.productName() == null ? "" : request.productName())
                    .header(HEADER_SESSION_ID, request.sessionId().toString())
                    .header("Authorization", "Bearer " + (properties.apiKey() == null ? "" : properties.apiKey()))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(request.portraitBytes()))
                    .build();
            HttpResponse<byte[]> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() / 100 != 2) {
                throw new TryOnProviderException("AI provider returned HTTP " + response.statusCode());
            }
            BufferedImage image = ImageIO.read(new ByteArrayInputStream(response.body()));
            if (image == null) {
                throw new TryOnProviderException("AI provider returned an unsupported image payload");
            }
            int latency = (int) (System.currentTimeMillis() - started);
            String contentType = response.headers().firstValue("Content-Type").orElse("image/jpeg");
            if (!contentType.startsWith("image/")) {
                contentType = "image/jpeg";
            }
            int estimatedCost = properties.estimatedCostVnd() > 0 ? properties.estimatedCostVnd() : 400;
            return new TryOnResult(response.body(), contentType, providerName(), latency, estimatedCost);
        } catch (java.net.http.HttpTimeoutException ex) {
            throw new TryOnTimeoutException("AI provider timed out after " + timeoutSeconds + " seconds", ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new TryOnTimeoutException("AI request interrupted", ex);
        } catch (TryOnProviderException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new TryOnProviderException("AI provider call failed", ex);
        }
    }
}
