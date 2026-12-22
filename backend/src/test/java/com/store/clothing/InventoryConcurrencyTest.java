package com.store.clothing;

import com.store.clothing.common.InsufficientStockException;
import com.store.clothing.domain.entity.Product;
import com.store.clothing.domain.entity.ProductVariant;
import com.store.clothing.domain.enums.PaymentMethod;
import com.store.clothing.domain.enums.ProductStatus;
import com.store.clothing.dto.request.CheckoutItemRequest;
import com.store.clothing.dto.request.CheckoutRequest;
import com.store.clothing.repository.OrderRepository;
import com.store.clothing.repository.ProductRepository;
import com.store.clothing.repository.ProductVariantRepository;
import com.store.clothing.service.OrderService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class InventoryConcurrencyTest extends AbstractIntegrationTest {

    private static final int THREADS = 20;
    private static final int STOCK = 10;

    @Autowired
    private OrderService orderService;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductVariantRepository variantRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Test
    void twentyConcurrentCheckoutsNeverOversellLimitedStock() throws Exception {
        Product product = new Product();
        product.setSlug("concurrency-" + UUID.randomUUID());
        product.setName("Concurrency Test Tee");
        product.setCategory("Tops");
        product.setDescription("Test product");
        product.setFabricSpecs("Cotton");
        product.setSizeChartJson("{\"unit\":\"cm\",\"rows\":[]}");
        product.setBasePriceVnd(100_000);
        product.setStatus(ProductStatus.ACTIVE);
        product = productRepository.saveAndFlush(product);

        ProductVariant variant = new ProductVariant();
        variant.setProduct(product);
        variant.setSku("CONC-" + UUID.randomUUID().toString().substring(0, 12));
        variant.setSize("M");
        variant.setColor("Black");
        variant.setColorHex("#171717");
        variant.setStockQty(STOCK);
        variant.setReservedQty(0);
        variant.setActive(true);
        variant = variantRepository.saveAndFlush(variant);
        UUID variantId = variant.getId();

        CountDownLatch ready = new CountDownLatch(THREADS);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(THREADS);
        AtomicInteger success = new AtomicInteger();
        List<Throwable> failures = Collections.synchronizedList(new ArrayList<>());
        ExecutorService executor = Executors.newFixedThreadPool(THREADS);

        for (int i = 0; i < THREADS; i++) {
            final int index = i;
            executor.submit(() -> {
                ready.countDown();
                try {
                    start.await(10, TimeUnit.SECONDS);
                    CheckoutRequest request = new CheckoutRequest(
                            List.of(new CheckoutItemRequest(variantId, 1)),
                            "Buyer " + index,
                            "090000" + String.format("%04d", index),
                            "1 Concurrency Street, District 1, HCMC",
                            PaymentMethod.COD,
                            null,
                            "test",
                            "concurrency"
                    );
                    orderService.checkout(request, null);
                    success.incrementAndGet();
                } catch (Throwable ex) {
                    failures.add(ex);
                } finally {
                    done.countDown();
                }
            });
        }

        assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
        start.countDown();
        assertThat(done.await(60, TimeUnit.SECONDS)).isTrue();
        executor.shutdownNow();

        assertThat(success.get()).isEqualTo(STOCK);
        assertThat(failures).hasSize(THREADS - STOCK);
        assertThat(failures).allMatch(ex -> ex instanceof InsufficientStockException);

        ProductVariant reloaded = variantRepository.findById(variantId).orElseThrow();
        assertThat(reloaded.getStockQty()).isEqualTo(STOCK);
        assertThat(reloaded.getReservedQty()).isEqualTo(STOCK);
        assertThat(reloaded.getStockQty() - reloaded.getReservedQty()).isZero();

        assertThat(orderRepository.countOrdersForVariant(variantId)).isEqualTo(STOCK);
    }
}
