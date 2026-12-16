package com.catalogue.model;

import java.time.Instant;

public record Product(
        long id,
        String sku,
        String name,
        String category,
        String brand,
        String description,
        long priceCents,
        int stockQuantity,
        double rating,
        Instant createdAt
) {
}
