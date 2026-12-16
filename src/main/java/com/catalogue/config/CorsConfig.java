package com.catalogue.config;

import com.catalogue.security.SecurityStartupValidator;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.List;

@Configuration
public class CorsConfig implements WebMvcConfigurer {

    private final CatalogueProperties properties;
    private final SecurityStartupValidator startupValidator;

    public CorsConfig(CatalogueProperties properties, SecurityStartupValidator startupValidator) {
        this.properties = properties;
        this.startupValidator = startupValidator;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        startupValidator.validateCorsConfiguration();
        CatalogueProperties.Cors cors = properties.getCors();

        List<String> origins = cors.getAllowedOrigins().stream().map(String::trim).toList();
        List<String> methods = cors.getAllowedMethods().stream().map(String::trim).toList();
        List<String> headers = cors.getAllowedHeaders().stream().map(String::trim).toList();
        List<String> exposed = cors.getExposedHeaders().stream().map(String::trim).toList();

        registry.addMapping("/api/**")
                .allowedOrigins(origins.toArray(String[]::new))
                .allowedMethods(methods.toArray(String[]::new))
                .allowedHeaders(headers.toArray(String[]::new))
                .exposedHeaders(exposed.toArray(String[]::new))
                .allowCredentials(cors.isAllowCredentials())
                .maxAge(cors.getMaxAgeSeconds());
    }
}
