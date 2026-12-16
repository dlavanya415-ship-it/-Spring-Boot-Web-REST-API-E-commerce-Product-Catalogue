package com.catalogue.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;

@Validated
@ConfigurationProperties(prefix = "catalogue")
public class CatalogueProperties {

    @Valid
    private Cors cors = new Cors();

    @Valid
    private Seed seed = new Seed();

    @Valid
    private Pagination pagination = new Pagination();

    @Valid
    private Security security = new Security();

    public Cors getCors() {
        return cors;
    }

    public void setCors(Cors cors) {
        this.cors = cors;
    }

    public Seed getSeed() {
        return seed;
    }

    public void setSeed(Seed seed) {
        this.seed = seed;
    }

    public Pagination getPagination() {
        return pagination;
    }

    public void setPagination(Pagination pagination) {
        this.pagination = pagination;
    }

    public Security getSecurity() {
        return security;
    }

    public void setSecurity(Security security) {
        this.security = security;
    }

    public static class Cors {
        @NotEmpty(message = "catalogue.cors.allowed-origins must not be empty")
        private List<String> allowedOrigins = List.of("http://localhost:3000");

        @NotEmpty(message = "catalogue.cors.allowed-methods must not be empty")
        private List<String> allowedMethods = List.of("GET", "POST", "OPTIONS");

        @NotEmpty(message = "catalogue.cors.allowed-headers must not be empty")
        private List<String> allowedHeaders = List.of("Content-Type", "Accept");

        private List<String> exposedHeaders = List.of("X-Execution-Time-Ns", "X-Execution-Time-Ms", "Location");

        private boolean allowCredentials = false;

        @Min(0)
        @Max(86400)
        private long maxAgeSeconds = 3600L;

        public List<String> getAllowedOrigins() {
            return allowedOrigins;
        }

        public void setAllowedOrigins(List<String> allowedOrigins) {
            this.allowedOrigins = allowedOrigins;
        }

        public List<String> getAllowedMethods() {
            return allowedMethods;
        }

        public void setAllowedMethods(List<String> allowedMethods) {
            this.allowedMethods = allowedMethods;
        }

        public List<String> getAllowedHeaders() {
            return allowedHeaders;
        }

        public void setAllowedHeaders(List<String> allowedHeaders) {
            this.allowedHeaders = allowedHeaders;
        }

        public List<String> getExposedHeaders() {
            return exposedHeaders;
        }

        public void setExposedHeaders(List<String> exposedHeaders) {
            this.exposedHeaders = exposedHeaders;
        }

        public boolean isAllowCredentials() {
            return allowCredentials;
        }

        public void setAllowCredentials(boolean allowCredentials) {
            this.allowCredentials = allowCredentials;
        }

        public long getMaxAgeSeconds() {
            return maxAgeSeconds;
        }

        public void setMaxAgeSeconds(long maxAgeSeconds) {
            this.maxAgeSeconds = maxAgeSeconds;
        }
    }

    public static class Seed {
        private boolean enabled = true;

        @Min(0)
        @Max(100000)
        private int count = 10000;

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public int getCount() {
            return count;
        }

        public void setCount(int count) {
            this.count = count;
        }
    }

    public static class Pagination {
        @Min(1)
        @Max(100)
        private int defaultSize = 20;

        @Min(1)
        @Max(100)
        private int maxSize = 100;

        @Min(1)
        @Max(10000)
        private int maxPageIndex = 10000;

        public int getDefaultSize() {
            return defaultSize;
        }

        public void setDefaultSize(int defaultSize) {
            this.defaultSize = defaultSize;
        }

        public int getMaxSize() {
            return maxSize;
        }

        public void setMaxSize(int maxSize) {
            this.maxSize = maxSize;
        }

        public int getMaxPageIndex() {
            return maxPageIndex;
        }

        public void setMaxPageIndex(int maxPageIndex) {
            this.maxPageIndex = maxPageIndex;
        }
    }

    public static class Security {
        private boolean failOnSecretPatterns = true;

        public boolean isFailOnSecretPatterns() {
            return failOnSecretPatterns;
        }

        public void setFailOnSecretPatterns(boolean failOnSecretPatterns) {
            this.failOnSecretPatterns = failOnSecretPatterns;
        }
    }
}
