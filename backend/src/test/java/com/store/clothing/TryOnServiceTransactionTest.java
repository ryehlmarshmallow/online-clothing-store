package com.store.clothing;

import com.store.clothing.adapter.ai.AiTryOnAdapter;
import com.store.clothing.adapter.ai.TryOnProviderException;
import com.store.clothing.adapter.ai.TryOnResult;
import com.store.clothing.adapter.storage.StorageAdapter;
import com.store.clothing.common.BadRequestException;
import com.store.clothing.common.PlaceholderImageFactory;
import com.store.clothing.domain.entity.ConsentRecord;
import com.store.clothing.domain.entity.CreditLedgerEntry;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.TryOnSession;
import com.store.clothing.domain.entity.User;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.domain.enums.Role;
import com.store.clothing.domain.enums.TryOnStatus;
import com.store.clothing.domain.enums.VipTier;
import com.store.clothing.dto.response.TryOnResponse;
import com.store.clothing.repository.ConsentRecordRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.TryOnSessionRepository;
import com.store.clothing.repository.UserRepository;
import com.store.clothing.service.CreditService;
import com.store.clothing.service.TryOnService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;

class TryOnServiceTransactionTest extends AbstractIntegrationTest {

    @Autowired
    private TryOnService tryOnService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ConsentRecordRepository consentRepository;

    @Autowired
    private TryOnSessionRepository sessionRepository;

    @MockitoSpyBean
    private StorageAdapter storageAdapter;

    @MockitoBean(name = "mockAiTryOnAdapter")
    private AiTryOnAdapter aiTryOnAdapter;

    @MockitoBean
    private CreditService creditService;

    @Test
    void creditFailureDeletesOutputAndPersistsFailedWithoutUnexpectedRollback() throws Exception {
        Fixture fixture = fixture();
        when(creditService.balance(fixture.user().getId())).thenReturn(3);
        when(aiTryOnAdapter.generate(any())).thenReturn(jpegResult());
        when(creditService.consumeTryOn(any(), any()))
                .thenThrow(new IllegalStateException("ledger unavailable"));

        TryOnResponse response = generate(fixture);

        assertThat(response.status()).isEqualTo(TryOnStatus.FAILED);
        assertThat(response.errorMessage()).contains("Credit could not be charged");
        assertThat(response.estimatedCostVnd()).isZero();
        assertThat(storageAdapter.exists(outputKey(fixture, response))).isFalse();

        TryOnSession stored = sessionRepository.findById(response.id()).orElseThrow();
        assertThat(stored.getStatus()).isEqualTo(TryOnStatus.FAILED);
        assertThat(stored.getOutputStorageKey()).isNull();
        assertThat(stored.getEstimatedCostVnd()).isZero();
    }

    @Test
    void nullCreditConsumptionDeletesOutputAndPersistsFailed() throws Exception {
        Fixture fixture = fixture();
        when(creditService.balance(fixture.user().getId())).thenReturn(3);
        when(aiTryOnAdapter.generate(any())).thenReturn(jpegResult());
        when(creditService.consumeTryOn(any(), any())).thenReturn(null);

        TryOnResponse response = generate(fixture);

        assertThat(response.status()).isEqualTo(TryOnStatus.FAILED);
        assertThat(response.errorMessage()).contains("Credit could not be charged");
        assertThat(storageAdapter.exists(outputKey(fixture, response))).isFalse();
        assertThat(sessionRepository.findById(response.id()).orElseThrow().getStatus())
                .isEqualTo(TryOnStatus.FAILED);
    }

    @Test
    void portraitStorageFailureMarksSessionFailedBeforeThrowing() {
        Fixture fixture = fixture();
        when(creditService.balance(fixture.user().getId())).thenReturn(3);
        doThrow(new RuntimeException("disk full"))
                .when(storageAdapter)
                .putObject(startsWith("private/tryon/"), any(byte[].class), anyString());

        assertThatThrownBy(() -> generate(fixture))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("portrait");

        TryOnSession stored = sessionRepository
                .findByUserIdOrderByCreatedAtDesc(fixture.user().getId()).getFirst();
        assertThat(stored.getStatus()).isEqualTo(TryOnStatus.FAILED);
        assertThat(stored.getInputStorageKey()).isNull();
        assertThat(stored.getEstimatedCostVnd()).isZero();
    }

    @Test
    void providerMessageLongerThanColumnIsTruncatedSafely() throws Exception {
        Fixture fixture = fixture();
        when(creditService.balance(fixture.user().getId())).thenReturn(3);
        when(aiTryOnAdapter.generate(any()))
                .thenThrow(new TryOnProviderException("x".repeat(900)));

        TryOnResponse response = generate(fixture);

        assertThat(response.status()).isEqualTo(TryOnStatus.FAILED);
        assertThat(response.errorMessage()).hasSize(500);
        assertThat(response.errorMessage()).endsWith("...");
        assertThat(response.estimatedCostVnd()).isZero();
        assertThat(sessionRepository.findById(response.id()).orElseThrow().getErrorMessage())
                .hasSize(500);
    }

    @Test
    void providerCallRunsOutsideAnyDatabaseTransaction() throws Exception {
        Fixture fixture = fixture();
        when(creditService.balance(fixture.user().getId())).thenReturn(3);
        AtomicBoolean transactionActiveDuringProviderCall = new AtomicBoolean(true);
        when(aiTryOnAdapter.generate(any())).thenAnswer(_ -> {
            transactionActiveDuringProviderCall.set(TransactionSynchronizationManager.isActualTransactionActive());
            return jpegResult();
        });
        CreditLedgerEntry ledger = new CreditLedgerEntry();
        ledger.setId(UUID.randomUUID());
        when(creditService.consumeTryOn(any(), any())).thenReturn(ledger);

        TryOnResponse response = generate(fixture);

        assertThat(response.status()).isEqualTo(TryOnStatus.SUCCEEDED);
        // Phase 1 committed the PROCESSING row before the adapter ran, and phase 3 runs after it.
        assertThat(transactionActiveDuringProviderCall).isFalse();
    }

    @Test
    void successfulConsumptionFinalizesSucceededSession() throws Exception {
        Fixture fixture = fixture();
        when(creditService.balance(fixture.user().getId())).thenReturn(3);
        when(aiTryOnAdapter.generate(any())).thenReturn(jpegResult());
        CreditLedgerEntry ledger = new CreditLedgerEntry();
        ledger.setId(UUID.randomUUID());
        when(creditService.consumeTryOn(any(), any())).thenReturn(ledger);

        TryOnResponse response = generate(fixture);

        assertThat(response.status()).isEqualTo(TryOnStatus.SUCCEEDED);
        assertThat(response.estimatedCostVnd()).isEqualTo(400);
        assertThat(storageAdapter.exists(outputKey(fixture, response))).isTrue();
        TryOnSession stored = sessionRepository.findById(response.id()).orElseThrow();
        assertThat(stored.getCreditLedgerId()).isEqualTo(ledger.getId());
        assertThat(stored.getOutputStorageKey()).isNotBlank();
        assertThat(stored.getProviderName()).isEqualTo("sd-cpp-test");
        assertThat(stored.getLatencyMs()).isEqualTo(12);
    }

    private TryOnResponse generate(Fixture fixture) {
        return tryOnService.generate(fixture.user().getId(), fixture.product().getId(),
                new MockMultipartFile("file", "portrait.png", "image/png", portraitBytes()));
    }

    private String outputKey(Fixture fixture, TryOnResponse response) {
        return "private/tryon/" + fixture.user().getId() + "/" + response.id() + "/output.jpg";
    }

    private TryOnResult jpegResult() {
        return new TryOnResult(jpegBytes(), "image/jpeg", "sd-cpp-test", 12, 400);
    }

    private Fixture fixture() {
        User user = new User();
        user.setEmail("tryon-tx-" + UUID.randomUUID() + "@store.local");
        user.setPhone("094" + String.format("%07d",
                Math.abs(UUID.randomUUID().getLeastSignificantBits()) % 10_000_000));
        user.setFullName("Try On Transaction Tester");
        user.setPasswordHash("not-used-in-test");
        user.setRole(Role.CUSTOMER);
        user.setVipTier(VipTier.STANDARD);
        user.setPhoneVerified(true);
        user.setActive(true);
        user = userRepository.saveAndFlush(user);

        ConsentRecord consent = new ConsentRecord();
        consent.setUserId(user.getId());
        consent.setPolicyVersion("v1.0");
        consent.setPurpose("VIRTUAL_TRY_ON");
        consent.setConsentedAt(Instant.now());
        consentRepository.saveAndFlush(consent);

        Product product = new Product();
        product.setSlug("tryon-tx-" + UUID.randomUUID());
        product.setName("Transaction Test Dress");
        product.setCategory("Dresses");
        product.setDescription("Test");
        product.setFabricSpecs("Test");
        product.setBasePriceVnd(400_000);
        product.setStatus(ProductStatus.ACTIVE);
        String garmentKey = "test/garment-" + UUID.randomUUID() + ".png";
        storageAdapter.putObject(garmentKey, PlaceholderImageFactory.withDefaults().garment(
                "Transaction Test Dress", "Dresses", 400_000, "#6E1F2A"), "image/png");
        product.setGarmentTryOnKey(garmentKey);
        product = productRepository.saveAndFlush(product);

        return new Fixture(user, product);
    }

    private byte[] portraitBytes() {
        return PlaceholderImageFactory.withDefaults().lookbook("Portrait", "Tops", 0, "#D8C3A5", "PORTRAIT");
    }

    private byte[] jpegBytes() {
        return new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0, 0, 0};
    }

    private record Fixture(User user, Product product) {
    }
}
