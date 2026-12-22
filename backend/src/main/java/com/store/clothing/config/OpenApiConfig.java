package com.store.clothing.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@RequiredArgsConstructor
public class OpenApiConfig {

    private final BrandProperties brandProperties;

    @Bean
    public OpenAPI clothingStoreOpenApi() {
        SecurityScheme cookieScheme = new SecurityScheme()
                .type(SecurityScheme.Type.APIKEY)
                .in(SecurityScheme.In.COOKIE)
                .name("ACCESS_TOKEN")
                .description("HttpOnly session cookie issued by login or registration.");
        SecurityScheme bearerScheme = new SecurityScheme()
                .type(SecurityScheme.Type.HTTP)
                .scheme("bearer")
                .bearerFormat("JWT")
                .description("Optional Bearer token for Swagger UI and API tools.");
        return new OpenAPI()
                .info(new Info()
                        .title(brandProperties.name() + " API")
                        .version("1.0.0")
                        .description("REST API for storefront, virtual try-on, credits, payments, and back-office operations.")
                        .contact(new Contact().name(brandProperties.name()).email(brandProperties.supportEmail())))
                .addSecurityItem(new SecurityRequirement().addList("cookieAuth"))
                .components(new Components()
                        .addSecuritySchemes("cookieAuth", cookieScheme)
                        .addSecuritySchemes("bearerAuth", bearerScheme));
    }
}
