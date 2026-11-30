package com.store.clothing.adapter.ai;

import com.store.clothing.common.PlaceholderImageFactory;
import com.store.clothing.config.AiProperties;
import com.store.clothing.config.SdCppProperties;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SdCppAiTryOnAdapterTest {

    private static final Pattern EXTRA_ARGS =
            Pattern.compile("<sd_cpp_extra_args>(.*?)</sd_cpp_extra_args>", Pattern.DOTALL);
    private static final int DEFAULT_TIMEOUT_SECONDS = 30;
    private static final String TEST_API_KEY = "test-sd-cpp-key";

    private final ObjectMapper objectMapper = new ObjectMapper();
    private HttpServer server;
    private ExecutorService serverExecutor;
    private int port;

    @AfterEach
    void stopServer() {
        if (server != null) {
            server.stop(0);
            server = null;
        }
        if (serverExecutor != null) {
            serverExecutor.shutdownNow();
            serverExecutor = null;
        }
    }

    @Test
    void sendsPortraitThenGarmentWithBearerAuthAndExtraArgs() throws Exception {
        byte[] responseImage = pngBytes();
        AtomicReference<CapturedRequest> captured = new AtomicReference<>();
        start(exchange -> {
            captured.set(new CapturedRequest(
                    exchange.getRequestHeaders().getFirst("Authorization"),
                    exchange.getRequestHeaders().getFirst("Content-Type"),
                    exchange.getRequestBody().readAllBytes()));
            respondWithImage(exchange, responseImage);
        });

        TryOnResult result = adapter(TEST_API_KEY)
                .generate(request(pngBytes(), jpegBytes(), 30));

        assertThat(result.contentType()).isEqualTo("image/png");
        assertThat(result.providerName()).isEqualTo("sd-cpp");
        assertThat(result.imageBytes()).isEqualTo(responseImage);

        CapturedRequest request = captured.get();
        assertThat(request).isNotNull();
        assertThat(request.authorization()).isEqualTo("Bearer " + TEST_API_KEY);
        assertThat(request.contentType()).startsWith("multipart/form-data; boundary=");

        String body = new String(request.body(), StandardCharsets.ISO_8859_1);
        int portraitIndex = body.indexOf("filename=\"portrait.png\"");
        int garmentIndex = body.indexOf("filename=\"garment.jpg\"");
        assertThat(portraitIndex).isGreaterThan(-1);
        assertThat(garmentIndex).isGreaterThan(portraitIndex);
        assertThat(body.substring(portraitIndex, garmentIndex)).contains("Content-Type: image/png");
        assertThat(body.substring(garmentIndex)).contains("Content-Type: image/jpeg");

        assertThat(body).contains("name=\"size\"");
        assertThat(body).contains("768x1024");
        assertThat(body).contains("name=\"output_format\"");
        assertThat(body).contains("jpeg");

        String prompt = promptValue(body);
        assertThat(prompt).contains("in the top shown");
        Matcher matcher = EXTRA_ARGS.matcher(prompt);
        assertThat(matcher.find()).isTrue();
        JsonNode extra = objectMapper.readTree(matcher.group(1));
        assertThat(extra.path("sample_params").path("sample_steps").asInt()).isEqualTo(8);
        assertThat(extra.path("sample_params").path("sample_method").asString()).isEqualTo("euler");
        assertThat(extra.path("sample_params").path("custom_sigmas").size()).isEqualTo(9);
        assertThat(extra.path("sample_params").path("guidance").path("txt_cfg").asDouble())
                .isEqualTo(1.0);
    }

    @Test
    void detectsJpegResponseFromMagicBytes() throws Exception {
        byte[] responseImage = jpegBytes();
        start(exchange -> respondWithImage(exchange, responseImage));

        TryOnResult result = adapter(null)
                .generate(request(pngBytes(), pngBytes(), 30));

        assertThat(result.contentType()).isEqualTo("image/jpeg");
        assertThat(result.imageBytes()).isEqualTo(responseImage);
    }

    @Test
    void rejectsWebpPortraitBeforeCallingTheServer() {
        byte[] webp = new byte[] {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' '};

        assertThatThrownBy(() -> adapter(null).generate(request(webp, pngBytes(), 30)))
                .isInstanceOf(TryOnProviderException.class)
                .hasMessageContaining("WebP");
    }

    @Test
    void rejectsMissingGarmentBeforeCallingTheServer() {
        assertThatThrownBy(() -> adapter(null).generate(request(pngBytes(), null, 30)))
                .isInstanceOf(TryOnProviderException.class)
                .hasMessageContaining("garment image is required");
    }

    @Test
    void mapsUnreachableServerToProviderException() throws Exception {
        HttpServer dead = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        dead.start();
        int deadPort = dead.getAddress().getPort();
        dead.stop(0);

        SdCppAiTryOnAdapter adapter = new SdCppAiTryOnAdapter(
                new AiProperties("sd-cpp", "http://127.0.0.1:" + deadPort, null, 2, 400),
                properties(), objectMapper);

        assertThatThrownBy(() -> adapter.generate(request(pngBytes(), pngBytes(), 2)))
                .isInstanceOf(TryOnProviderException.class)
                .hasMessageContaining("unreachable");
    }

    @Test
    void mapsServerErrorToProviderExceptionWithServerMessage() throws Exception {
        start(exchange -> respond(exchange, 500, "{\"error\":{\"message\":\"CUDA out of memory\"}}"));

        assertThatThrownBy(() -> adapter(null).generate(request(pngBytes(), pngBytes(), 30)))
                .isInstanceOf(TryOnProviderException.class)
                .hasMessageContaining("CUDA out of memory");
    }

    @Test
    void mapsStalledServerToTimeoutException() throws Exception {
        start(exchange -> {
            exchange.getRequestBody().readAllBytes();
            try {
                Thread.sleep(3_000);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
            }
            respondWithImage(exchange, pngBytes());
        });

        assertThatThrownBy(() -> {
            // A zero/negative request deadline keeps max(deadline + 5, ai timeout) at one second.
            SdCppAiTryOnAdapter timeoutAdapter = new SdCppAiTryOnAdapter(
                    new AiProperties("sd-cpp", "http://127.0.0.1:" + port, null, 1, 400),
                    properties(), objectMapper);
            timeoutAdapter.generate(request(pngBytes(), pngBytes(), -5));
        })
                .isInstanceOf(TryOnTimeoutException.class)
                .hasMessageContaining("did not respond");
    }

    @Test
    void rejectsConcurrentInferenceWhileTheGpuIsBusy() throws Exception {
        CountDownLatch arrived = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        start(exchange -> {
            exchange.getRequestBody().readAllBytes();
            arrived.countDown();
            try {
                if (!release.await(5, TimeUnit.SECONDS)) {
                    exchange.close();
                    return;
                }
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                exchange.close();
                return;
            }
            respondWithImage(exchange, pngBytes());
        });

        SdCppAiTryOnAdapter adapter = adapter(null);
        try (ExecutorService firstCall = Executors.newSingleThreadExecutor()) {
            try {
                Future<TryOnResult> first = firstCall.submit(
                        () -> adapter.generate(request(pngBytes(), pngBytes(), DEFAULT_TIMEOUT_SECONDS)));
                assertThat(arrived.await(5, TimeUnit.SECONDS)).isTrue();

                assertThatThrownBy(() -> adapter.generate(
                        request(pngBytes(), pngBytes(), DEFAULT_TIMEOUT_SECONDS)))
                        .isInstanceOf(TryOnProviderException.class)
                        .hasMessageContaining("busy");

                release.countDown();
                assertThat(first.get(10, TimeUnit.SECONDS).providerName()).isEqualTo("sd-cpp");
            } finally {
                release.countDown();
            }
        }
    }

    private SdCppAiTryOnAdapter adapter(String apiKey) {
        return new SdCppAiTryOnAdapter(
                new AiProperties("sd-cpp", "http://127.0.0.1:" + port, apiKey,
                        DEFAULT_TIMEOUT_SECONDS, 400),
                properties(), objectMapper);
    }

    private SdCppProperties properties() {
        return new SdCppProperties("768x1024", "jpeg", 8, "euler", 1.0, null, null);
    }

    private TryOnRequest request(byte[] portrait, byte[] garment, int timeoutSeconds) {
        return new TryOnRequest(
                UUID.randomUUID(),
                UUID.randomUUID(),
                "Test Tee",
                "Tops",
                "#F4F4F4",
                portrait,
                "portrait.png",
                garment,
                timeoutSeconds);
    }

    private void start(HttpHandler handler) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/images/edits", handler);
        serverExecutor = Executors.newThreadPerTaskExecutor(
                Thread.ofVirtual().name("sd-cpp-test-", 0).factory());
        server.setExecutor(serverExecutor);
        server.start();
        port = server.getAddress().getPort();
    }

    private void respondWithImage(HttpExchange exchange, byte[] image) throws IOException {
        String body = "{\"created\":1,\"data\":[{\"b64_json\":\""
                + Base64.getEncoder().encodeToString(image) + "\"}]}";
        respond(exchange, 200, body);
    }

    private void respond(HttpExchange exchange, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
        exchange.close();
    }

    private String promptValue(String body) {
        int header = body.indexOf("name=\"prompt\"");
        assertThat(header).isGreaterThan(-1);
        int start = body.indexOf("\r\n\r\n", header) + 4;
        int end = body.indexOf("\r\n--", start);
        assertThat(end).isGreaterThan(start);
        return body.substring(start, end);
    }

    private byte[] pngBytes() {
        return PlaceholderImageFactory.withDefaults().lookbook("Portrait", "Tops", 0, "#D8C3A5", "PORTRAIT");
    }

    private byte[] jpegBytes() throws IOException {
        BufferedImage image = new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "jpg", out);
        return out.toByteArray();
    }

    private record CapturedRequest(String authorization, String contentType, byte[] body) {
    }
}
