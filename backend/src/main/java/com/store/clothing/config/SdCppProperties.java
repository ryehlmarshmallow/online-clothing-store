package com.store.clothing.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app.ai.sd-cpp")
public record SdCppProperties(
        String size,
        String outputFormat,
        int sampleSteps,
        String sampleMethod,
        double txtCfg,
        List<Double> customSigmas,
        String promptTemplate
) {

    public static final String DEFAULT_SIZE = "768x1024";
    public static final String DEFAULT_OUTPUT_FORMAT = "jpeg";
    public static final int DEFAULT_SAMPLE_STEPS = 8;
    public static final String DEFAULT_SAMPLE_METHOD = "euler";
    public static final double DEFAULT_TXT_CFG = 1.0;

    /**
     * Qwen-Image 2.1 Turbo eight-step schedule captured from a verified local sd-server run.
     * Nine sigmas define eight sampling steps and must end in 0.0.
     */
    public static final List<Double> DEFAULT_CUSTOM_SIGMAS = List.of(
            1.0,
            0.9784529805183411,
            0.9541800022125244,
            0.9266260266304016,
            0.8950799703598022,
            0.8451480269432068,
            0.7045339941978455,
            0.4145680069923401,
            0.0
    );

    public static final String DEFAULT_PROMPT_TEMPLATE =
            "Virtual try-on. Dress the person in the first image in the {garment} shown in the second image. "
                    + "Replace their current outfit with the garment from the second image. "
                    + "Keep their face, hair, skin tone, hands, body pose, and background identical. "
                    + "Preserve the original lighting, camera angle, and framing. Photorealistic result.";

    public SdCppProperties {
        size = isBlank(size) ? DEFAULT_SIZE : size.trim();
        outputFormat = isBlank(outputFormat) ? DEFAULT_OUTPUT_FORMAT : outputFormat.trim();
        sampleSteps = sampleSteps > 0 ? sampleSteps : DEFAULT_SAMPLE_STEPS;
        sampleMethod = isBlank(sampleMethod) ? DEFAULT_SAMPLE_METHOD : sampleMethod.trim();
        txtCfg = txtCfg > 0 ? txtCfg : DEFAULT_TXT_CFG;
        customSigmas = customSigmas == null || customSigmas.isEmpty()
                ? DEFAULT_CUSTOM_SIGMAS
                : List.copyOf(customSigmas);
        promptTemplate = isBlank(promptTemplate) ? DEFAULT_PROMPT_TEMPLATE : promptTemplate.trim();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
