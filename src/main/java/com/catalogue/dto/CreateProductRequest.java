package com.catalogue.dto;

import com.catalogue.validation.SafeText;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateProductRequest(
        @NotBlank(message = "sku is required")
        @Size(min = 3, max = 32, message = "sku must be between 3 and 32 characters")
        @Pattern(regexp = "^[A-Z0-9\\-]+$", message = "sku must contain only uppercase letters, digits, and hyphens")
        @SafeText
        String sku,

        @NotBlank(message = "name is required")
        @Size(min = 2, max = 120, message = "name must be between 2 and 120 characters")
        @SafeText
        String name,

        @NotBlank(message = "category is required")
        @Size(min = 2, max = 50, message = "category must be between 2 and 50 characters")
        @Pattern(regexp = "^[a-z0-9\\-]+$", message = "category must be lowercase alphanumeric with hyphens")
        @SafeText
        String category,

        @NotBlank(message = "brand is required")
        @Size(min = 2, max = 60, message = "brand must be between 2 and 60 characters")
        @SafeText
        String brand,

        @NotBlank(message = "description is required")
        @Size(min = 10, max = 500, message = "description must be between 10 and 500 characters")
        @SafeText
        String description,

        @NotNull(message = "priceCents is required")
        @Min(value = 1, message = "priceCents must be at least 1")
        @Max(value = 100_000_000L, message = "priceCents must not exceed 100,000,000")
        Long priceCents,

        @NotNull(message = "stockQuantity is required")
        @Min(value = 0, message = "stockQuantity must be 0 or greater")
        @Max(value = 1_000_000, message = "stockQuantity must not exceed 1,000,000")
        Integer stockQuantity,

        @DecimalMin(value = "0.0", message = "rating must be at least 0.0")
        @DecimalMax(value = "5.0", message = "rating must not exceed 5.0")
        Double rating
) {
}
