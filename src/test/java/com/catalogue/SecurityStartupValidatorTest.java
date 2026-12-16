package com.catalogue;

import com.catalogue.config.CatalogueProperties;
import com.catalogue.security.SecurityStartupValidator;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class SecurityStartupValidatorTest {

    @Autowired
    private CatalogueProperties properties;

    @Autowired
    private SecurityStartupValidator validator;

    @Test
    void bindsExternalizedPropertiesWithoutWildcards() {
        assertTrue(properties.getSeed().isEnabled());
        assertEquals(10_000, properties.getSeed().getCount());
        assertFalse(properties.getCors().getAllowedOrigins().contains("*"));
        assertFalse(properties.getCors().getAllowedMethods().contains("*"));
        assertFalse(properties.getCors().getAllowedHeaders().contains("*"));
        assertDoesNotThrow(() -> validator.validateConfiguration());
    }

    @Test
    void rejectsWildcardCorsOrigin() {
        CatalogueProperties unsafeProps = new CatalogueProperties();
        unsafeProps.getCors().setAllowedOrigins(List.of("*"));
        SecurityStartupValidator customValidator = new SecurityStartupValidator(unsafeProps, new StandardEnvironment());

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                customValidator::validateCorsConfiguration
        );
        assertTrue(ex.getMessage().contains("Wildcard CORS origins are prohibited"));
    }

    @Test
    void rejectsNonHttpCorsOriginScheme() {
        CatalogueProperties unsafeProps = new CatalogueProperties();
        unsafeProps.getCors().setAllowedOrigins(List.of("ftp://files.example.com"));
        SecurityStartupValidator customValidator = new SecurityStartupValidator(unsafeProps, new StandardEnvironment());

        assertThrows(IllegalStateException.class, customValidator::validateCorsConfiguration);
    }

    @Test
    void rejectsSecretLikeTokenPatternInConfiguration() {
        CatalogueProperties safeProps = new CatalogueProperties();
        StandardEnvironment env = new StandardEnvironment();
        env.getPropertySources().addFirst(new MapPropertySource(
                "applicationConfig: [classpath:/application.yml]",
                Map.of("custom.integration.token", "sk-test-1234567890abcdefghijklmnop")
        ));
        SecurityStartupValidator customValidator = new SecurityStartupValidator(safeProps, env);

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                customValidator::validateNoHardcodedSecretsInProperties
        );
        assertTrue(ex.getMessage().contains("Secret-like token pattern detected"));
    }

    @Test
    void rejectsHardcodedSensitivePropertyInConfigFileWhileAllowingPlaceholders() {
        CatalogueProperties safeProps = new CatalogueProperties();
        StandardEnvironment placeholderEnv = new StandardEnvironment();
        placeholderEnv.getPropertySources().addFirst(new MapPropertySource(
                "applicationConfig: [classpath:/application.yml]",
                Map.of("service.api-key", "${EXTERNAL_API_KEY}")
        ));
        assertDoesNotThrow(() -> new SecurityStartupValidator(safeProps, placeholderEnv).validateNoHardcodedSecretsInProperties());

        StandardEnvironment hardcodedEnv = new StandardEnvironment();
        hardcodedEnv.getPropertySources().addFirst(new MapPropertySource(
                "applicationConfig: [classpath:/application.yml]",
                Map.of("service.password", "hardcoded-literal-value")
        ));
        assertThrows(
                IllegalStateException.class,
                () -> new SecurityStartupValidator(safeProps, hardcodedEnv).validateNoHardcodedSecretsInProperties()
        );
    }
}
