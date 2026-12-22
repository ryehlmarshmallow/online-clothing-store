package com.store.clothing.adapter.ai;

import com.store.clothing.config.AiProperties;
import com.store.clothing.config.SdCppProperties;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.Semaphore;
import javax.imageio.ImageIO;

/**
 * Adapter for a local stable-diffusion.cpp {@code sd-server} instance.
 *
 * <p>The server is treated as a single-GPU resource: only one inference request may run at a
 * time, so callers fail fast instead of queueing work that would exhaust the request deadline.
 * The HTTP client is pinned to HTTP/1.1 because {@code cpp-httplib} does not support the h2c
 * upgrade that the JDK client would otherwise attempt.</p>
 */
@Service
@ConditionalOnProperty(prefix = "app.ai", name = "provider", havingValue = "sd-cpp")
@RequiredArgsConstructor
public class SdCppAiTryOnAdapter implements AiTryOnAdapter {

    private static final String BUSY_MESSAGE =
            "Try-on generator is busy with another request. Please retry in a moment.";
    private static final String IMAGE_FIELD = "image[]";
    private static final String BOUNDARY = "----SdCppTryOnBoundary";
    private static final byte[] CRLF = "\r\n".getBytes(StandardCharsets.US_ASCII);
    private static final int CONNECT_TIMEOUT_SECONDS = 5;

    private final AiProperties aiProperties;
    private final SdCppProperties sdCppProperties;
    private final ObjectMapper objectMapper;

    private final Semaphore gpuSemaphore = new Semaphore(1);

    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(CONNECT_TIMEOUT_SECONDS))
            .build();

    @Override
    public String providerName() {
        return "sd-cpp";
    }

    @Override
    public TryOnResult generate(TryOnRequest request) throws TryOnProviderException, TryOnTimeoutException {
        String endpoint = requireEndpoint();
        ImagePart portrait = imagePart(request.portraitBytes(), "portrait");
        ImagePart garment = imagePart(request.garmentBytes(), "garment");
        Duration timeout = requestTimeout(request);

        if (!gpuSemaphore.tryAcquire()) {
            throw new TryOnProviderException(BUSY_MESSAGE);
        }
        long started = System.currentTimeMillis();
        try {
            HttpRequest.Builder httpRequest = HttpRequest.newBuilder(URI.create(endpoint + "/v1/images/edits"))
                    .timeout(timeout)
                    .header("Content-Type", "multipart/form-data; boundary=" + BOUNDARY)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(multipartBody(portrait, garment, request)));
            String apiKey = aiProperties.apiKey();
            if (apiKey != null && !apiKey.isBlank()) {
                httpRequest.header("Authorization", "Bearer " + apiKey.trim());
            }
            HttpResponse<byte[]> response = httpClient.send(httpRequest.build(),
                    HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() / 100 != 2) {
                throw new TryOnProviderException(serverErrorMessage(response.statusCode(), response.body()));
            }
            return parseResponse(response.body(), started);
        } catch (ConnectException ex) {
            throw new TryOnProviderException("Try-on inference server is unreachable", ex);
        } catch (HttpTimeoutException ex) {
            throw new TryOnTimeoutException(
                    "Try-on inference server did not respond within " + timeout.toSeconds() + " seconds", ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new TryOnProviderException("The try-on inference request was interrupted", ex);
        } catch (IOException ex) {
            throw new TryOnProviderException("Could not call the try-on inference server", ex);
        } finally {
            gpuSemaphore.release();
        }
    }

    private String requireEndpoint() throws TryOnProviderException {
        String endpoint = aiProperties.endpoint();
        if (endpoint == null || endpoint.isBlank()) {
            throw new TryOnProviderException("AI_ENDPOINT is not configured for the sd-cpp provider");
        }
        String normalized = endpoint.trim();
        while (normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        try {
            URI uri = URI.create(normalized);
            if (uri.getScheme() == null || uri.getHost() == null) {
                throw new TryOnProviderException("AI_ENDPOINT must be an absolute http(s) URL");
            }
        } catch (IllegalArgumentException ex) {
            throw new TryOnProviderException("AI_ENDPOINT is not a valid URL", ex);
        }
        return normalized;
    }

    private Duration requestTimeout(TryOnRequest request) {
        long deadline = Math.max(request.timeoutSeconds() + 5L, aiProperties.timeoutSeconds());
        return Duration.ofSeconds(Math.max(1L, deadline));
    }

    private ImagePart imagePart(byte[] bytes, String label) throws TryOnProviderException {
        if (bytes == null || bytes.length == 0) {
            throw new TryOnProviderException(
                    "A " + label + " image is required for the local try-on server");
        }
        if (isWebp(bytes)) {
            throw new TryOnProviderException(
                    "WebP " + label + " images are not supported by the local try-on server. "
                            + "Upload a JPEG or PNG image instead.");
        }
        String contentType = detectImageType(bytes);
        if (contentType == null) {
            throw new TryOnProviderException(
                    "The " + label + " image must be a JPEG or PNG file");
        }
        String extension = "image/png".equals(contentType) ? ".png" : ".jpg";
        return new ImagePart(label + extension, contentType, bytes);
    }

    private byte[] multipartBody(ImagePart portrait, ImagePart garment, TryOnRequest request) {
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        writeImage(body, portrait);
        writeImage(body, garment);
        writeField(body, "size", sdCppProperties.size());
        writeField(body, "output_format", sdCppProperties.outputFormat());
        writeField(body, "prompt", prompt(request));
        writeString(body, "--" + BOUNDARY + "--\r\n");
        return body.toByteArray();
    }

    private void writeImage(ByteArrayOutputStream body, ImagePart image) {
        writeString(body, "--" + BOUNDARY + "\r\n");
        writeString(body, "Content-Disposition: form-data; name=\"" + IMAGE_FIELD + "\"; filename=\""
                + image.filename() + "\"\r\n");
        writeString(body, "Content-Type: " + image.contentType() + "\r\n\r\n");
        body.writeBytes(image.bytes());
        body.writeBytes(CRLF);
    }

    private void writeField(ByteArrayOutputStream body, String name, String value) {
        writeString(body, "--" + BOUNDARY + "\r\n");
        writeString(body, "Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n");
        writeString(body, value);
        body.writeBytes(CRLF);
    }

    private void writeString(ByteArrayOutputStream body, String value) {
        body.writeBytes(value.getBytes(StandardCharsets.UTF_8));
    }

    private String prompt(TryOnRequest request) {
        String garment = garmentPhrase(request.garmentCategory());
        String text = sdCppProperties.promptTemplate().replace("{garment}", garment);
        return text + " <sd_cpp_extra_args>" + extraArgsJson() + "</sd_cpp_extra_args>";
    }

    private String extraArgsJson() {
        Map<String, Object> guidance = new LinkedHashMap<>();
        guidance.put("txt_cfg", sdCppProperties.txtCfg());
        Map<String, Object> sampleParams = new LinkedHashMap<>();
        sampleParams.put("sample_steps", sdCppProperties.sampleSteps());
        sampleParams.put("sample_method", sdCppProperties.sampleMethod());
        sampleParams.put("custom_sigmas", sdCppProperties.customSigmas());
        sampleParams.put("guidance", guidance);
        Map<String, Object> root = new LinkedHashMap<>();
        root.put("sample_params", sampleParams);
        return objectMapper.writeValueAsString(root);
    }

    private String garmentPhrase(String category) {
        String normalized = category == null ? "" : category.trim().toLowerCase(Locale.ROOT);
        if (normalized.contains("dress")) {
            return "dress";
        }
        if (normalized.contains("outer") || normalized.contains("jacket") || normalized.contains("coat")) {
            return "outerwear";
        }
        if (normalized.contains("bottom") || normalized.contains("trouser")
                || normalized.contains("jean") || normalized.contains("pant")) {
            return "bottoms";
        }
        if (normalized.contains("top") || normalized.contains("shirt") || normalized.contains("tee")) {
            return "top";
        }
        return "garment";
    }

    private String serverErrorMessage(int statusCode, byte[] responseBody) {
        String body = responseBody == null ? "" : new String(responseBody, StandardCharsets.UTF_8);
        try {
            JsonNode error = objectMapper.readTree(body).path("error").path("message");
            String message = error.asString(null);
            if (message != null && !message.isBlank()) {
                return message.trim();
            }
        } catch (RuntimeException ignored) {
            // The body is not the OpenAI error envelope; fall back to the status line.
        }
        return "Try-on inference server returned HTTP " + statusCode;
    }

    private TryOnResult parseResponse(byte[] responseBody, long started) throws TryOnProviderException {
        String encoded;
        try {
            JsonNode data = objectMapper.readTree(responseBody).path("data").path(0).path("b64_json");
            encoded = data.asString(null);
        } catch (RuntimeException ex) {
            throw new TryOnProviderException("Try-on inference server returned an invalid response", ex);
        }
        if (encoded == null || encoded.isBlank()) {
            throw new TryOnProviderException("Try-on inference server returned no image");
        }
        byte[] imageBytes;
        try {
            imageBytes = Base64.getDecoder().decode(encoded);
        } catch (IllegalArgumentException ex) {
            throw new TryOnProviderException("Try-on inference server returned an invalid image payload", ex);
        }
        String contentType = detectImageType(imageBytes);
        if (contentType == null) {
            throw new TryOnProviderException("Try-on inference server returned an unsupported image format");
        }
        try {
            BufferedImage image = ImageIO.read(new ByteArrayInputStream(imageBytes));
            if (image == null) {
                throw new TryOnProviderException("Try-on inference server returned an undecodable image");
            }
        } catch (IOException ex) {
            throw new TryOnProviderException("Try-on inference server returned an undecodable image", ex);
        }
        int latencyMs = (int) Math.min(Integer.MAX_VALUE, System.currentTimeMillis() - started);
        return new TryOnResult(imageBytes, contentType, providerName(), latencyMs,
                aiProperties.estimatedCostVnd());
    }

    private boolean isWebp(byte[] bytes) {
        return bytes.length >= 12
                && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
    }

    private String detectImageType(byte[] bytes) {
        if (bytes == null || bytes.length < 4) {
            return null;
        }
        if ((bytes[0] & 0xFF) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G') {
            return "image/png";
        }
        if ((bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        return null;
    }

    private record ImagePart(String filename, String contentType, byte[] bytes) {
    }
}
