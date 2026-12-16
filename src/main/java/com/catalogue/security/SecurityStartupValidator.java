package com.catalogue.security;

import com.catalogue.config.CatalogueProperties;
import jakarta.annotation.PostConstruct;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.EnumerablePropertySource;
import org.springframework.core.env.PropertySource;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Startup configuration guard that validates:
 * 1. Explicit CORS allowlists (rejects "*" wildcards and malformed origins).
 * 2. Absence of secret-like values or hardcoded credential patterns in application properties.
 */
@Component
public class SecurityStartupValidator {

    private static final List<Pattern> FORBIDDEN_VALUE_PATTERNS = List.of(
            Pattern.compile("AIza[0-9A-Za-z\\-_]{20,}"),
            Pattern.compile("sk-[A-Za-z0-9\\-_]{16,}"),
            Pattern.compile("ghp_[A-Za-z0-9]{20,}"),
            Pattern.compile("AKIA[0-9A-Z]{16}"),
            Pattern.compile("(?i)-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----")
    );

    private static final Set<String> SENSITIVE_PROPERTY_TOKENS = Set.of(
            "password", "secret", "private_key", "private-key", "api_key", "api-key", "apikey", "access_token", "auth_token"
    );

    private static final Set<String> ALLOWED_METHODS = Set.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD");

    private final CatalogueProperties properties;
    private final ConfigurableEnvironment environment;

    public SecurityStartupValidator(CatalogueProperties properties, ConfigurableEnvironment environment) {
        this.properties = properties;
        this.environment = environment;
    }

    @PostConstruct
    public void validateConfiguration() {
        validateCorsConfiguration();
        if (properties.getSecurity().isFailOnSecretPatterns()) {
            validateNoHardcodedSecretsInProperties();
        }
    }

    public void validateCorsConfiguration() {
        CatalogueProperties.Cors cors = properties.getCors();
        for (String origin : cors.getAllowedOrigins()) {
            if (origin == null || origin.isBlank()) {
                throw new IllegalStateException("CORS allowed origin must not be blank");
            }
            String trimmed = origin.trim();
            if ("*".equals(trimmed) || trimmed.contains("*")) {
                throw new IllegalStateException("Wildcard CORS origins are prohibited; specify explicit origins instead");
            }
            validateHttpOrigin(trimmed);
        }

        for (String method : cors.getAllowedMethods()) {
            if (method == null || method.isBlank() || "*".equals(method.trim())) {
                throw new IllegalStateException("Wildcard or blank CORS methods are prohibited");
            }
            String normalized = method.trim().toUpperCase(Locale.ROOT);
            if (!ALLOWED_METHODS.contains(normalized)) {
                throw new IllegalStateException("Unsupported CORS method configured: " + normalized);
            }
        }

        for (String header : cors.getAllowedHeaders()) {
            if (header == null || header.isBlank() || "*".equals(header.trim())) {
                throw new IllegalStateException("Wildcard or blank CORS headers are prohibited");
            }
        }
    }

    private void validateHttpOrigin(String origin) {
        try {
            URI uri = new URI(origin);
            String scheme = uri.getScheme();
            if (scheme == null || (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme))) {
                throw new IllegalStateException("CORS origin must use http or https scheme: " + origin);
            }
            if (uri.getHost() == null || uri.getHost().isBlank()) {
                throw new IllegalStateException("CORS origin must contain a valid host: " + origin);
            }
        } catch (URISyntaxException ex) {
            throw new IllegalStateException("Malformed CORS origin URI: " + origin, ex);
        }
    }

    public void validateNoHardcodedSecretsInProperties() {
        for (PropertySource<?> source : environment.getPropertySources()) {
            if (!(source instanceof EnumerablePropertySource<?> enumerable)) {
                continue;
            }
            String sourceName = source.getName().toLowerCase(Locale.ROOT);
            // Inspect bundled config files (application.yml / properties) and catalogue config,
            // while allowing standard OS environment variables like GEMINI_API_KEY injected externally at runtime.
            boolean isConfigFileSource = sourceName.contains("application") || sourceName.contains("classpath");
            for (String key : enumerable.getPropertyNames()) {
                Object rawVal = enumerable.getProperty(key);
                if (!(rawVal instanceof String val) || val.isBlank()) {
                    continue;
                }
                for (Pattern pattern : FORBIDDEN_VALUE_PATTERNS) {
                    if (pattern.matcher(val).find()) {
                        throw new IllegalStateException("Secret-like token pattern detected in configuration key: " + key);
                    }
                }
                if (isConfigFileSource && isSensitiveKeyName(key) && !isPlaceholder(val)) {
                    throw new IllegalStateException("Hardcoded sensitive property detected in configuration file: " + key);
                }
            }
        }
    }

    private boolean isSensitiveKeyName(String key) {
        String lower = key.toLowerCase(Locale.ROOT);
        if (lower.startsWith("catalogue.security.")) {
            return false;
        }
        return SENSITIVE_PROPERTY_TOKENS.stream().anyMatch(lower::contains);
    }

    private boolean isPlaceholder(String val) {
        String trimmed = val.trim();
        return trimmed.startsWith("${") && trimmed.endsWith("}");
    }
}
