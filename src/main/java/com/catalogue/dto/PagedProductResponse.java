package com.catalogue.dto;

import com.catalogue.model.Product;

import java.util.List;

public record PagedProductResponse(
        List<Product> items,
        int page,
        int size,
        long totalItems,
        int totalPages,
        String sortBy,
        String sortDir,
        long executionTimeNanos,
        double executionTimeMs
) {
}
