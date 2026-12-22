package com.store.clothing.adapter.payment;

import com.store.clothing.config.PaymentProperties;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.TreeMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

@Service
@RequiredArgsConstructor
public class VnPaySandboxAdapter implements PaymentGatewayAdapter {

    private static final DateTimeFormatter VNPAY_DATE = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final PaymentProperties properties;

    @Override
    public String provider() {
        return "vnpay";
    }

    @Override
    public PaymentInitResult initialize(PaymentInitCommand command) {
        PaymentProperties.Vnpay config = properties.vnpay();
        ZonedDateTime now = ZonedDateTime.now(VIETNAM);
        TreeMap<String, String> params = new TreeMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", config.tmnCode());
        params.put("vnp_Amount", String.valueOf(command.amountVnd() * 100));
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", command.transactionId().toString());
        params.put("vnp_OrderInfo", "Thanh toan don hang " + command.targetReference());
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", config.returnUrl());
        params.put("vnp_IpAddr", "127.0.0.1");
        params.put("vnp_CreateDate", VNPAY_DATE.format(now));
        params.put("vnp_ExpireDate", VNPAY_DATE.format(now.plusMinutes(15)));

        String query = buildQuery(params);
        String secureHash = hmacSha512(config.hashSecret(), query);
        String url = config.payUrl() + "?" + query + "&vnp_SecureHash=" + secureHash;
        return new PaymentInitResult(provider(), url, false, command.transactionId().toString());
    }

    @Override
    public boolean verifyCallback(Map<String, String> parameters) {
        if (parameters == null || !parameters.containsKey("vnp_SecureHash")) {
            return false;
        }
        String provided = parameters.get("vnp_SecureHash");
        TreeMap<String, String> signable = new TreeMap<>(parameters);
        signable.remove("vnp_SecureHash");
        signable.remove("vnp_SecureHashType");
        String expected = hmacSha512(properties.vnpay().hashSecret(), buildQuery(signable));
        return constantTimeEquals(expected, provided);
    }

    private String buildQuery(Map<String, String> params) {
        StringBuilder builder = new StringBuilder();
        for (Map.Entry<String, String> entry : params.entrySet()) {
            if (entry.getValue() == null || entry.getValue().isEmpty()) {
                continue;
            }
            if (!builder.isEmpty()) {
                builder.append('&');
            }
            builder.append(URLEncoder.encode(entry.getKey(), StandardCharsets.UTF_8))
                    .append('=')
                    .append(URLEncoder.encode(entry.getValue(), StandardCharsets.UTF_8));
        }
        return builder.toString();
    }

    static String hmacSha512(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            byte[] digest = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte value : digest) {
                hex.append(String.format("%02x", value));
            }
            return hex.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("Could not sign VNPay request", ex);
        }
    }

    private boolean constantTimeEquals(String expected, String provided) {
        if (expected == null || provided == null) {
            return false;
        }
        return java.security.MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8), provided.getBytes(StandardCharsets.UTF_8));
    }
}
