package com.catalogue.service;

import com.catalogue.config.CatalogueProperties;
import com.catalogue.dto.BenchmarkReport;
import com.catalogue.dto.CreateProductRequest;
import com.catalogue.dto.PagedProductResponse;
import com.catalogue.exception.InvalidQueryParameterException;
import com.catalogue.exception.ProductNotFoundException;
import com.catalogue.model.Product;
import com.catalogue.repository.ProductCatalogueRepository;
import com.catalogue.validation.InputSanitizationService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ProductCatalogueService {

    private final ProductCatalogueRepository repository;
    private final InputSanitizationService sanitizationService;
    private final CatalogueProperties properties;

    public ProductCatalogueService(
            ProductCatalogueRepository repository,
            InputSanitizationService sanitizationService,
            CatalogueProperties properties
    ) {
        this.repository = repository;
        this.sanitizationService = sanitizationService;
        this.properties = properties;
    }

    public PagedProductResponse listProducts(
            String category,
            String query,
            Long minPriceCents,
            Long maxPriceCents,
            Boolean inStockOnly,
            String sortBy,
            String sortDir,
            Integer page,
            Integer size
    ) {
        String safeCategory = sanitizationService.validateOptionalCategory(category);
        String safeQuery = sanitizationService.validateOptionalQuery(query);
        String safeSortBy = sanitizationService.validateSortBy(sortBy);
        String safeSortDir = sanitizationService.validateSortDir(sortDir);

        int resolvedPage = page != null ? page : 0;
        int resolvedSize = size != null ? size : properties.getPagination().getDefaultSize();

        if (resolvedPage < 0 || resolvedPage > properties.getPagination().getMaxPageIndex()) {
            throw new InvalidQueryParameterException(
                    "page",
                    "page must be between 0 and " + properties.getPagination().getMaxPageIndex()
            );
        }
        if (resolvedSize < 1 || resolvedSize > properties.getPagination().getMaxSize()) {
            throw new InvalidQueryParameterException(
                    "size",
                    "size must be between 1 and " + properties.getPagination().getMaxSize()
            );
        }
        if (minPriceCents != null && (minPriceCents < 0 || minPriceCents > 100_000_000L)) {
            throw new InvalidQueryParameterException("minPriceCents", "minPriceCents must be between 0 and 100,000,000");
        }
        if (maxPriceCents != null && (maxPriceCents < 0 || maxPriceCents > 100_000_000L)) {
            throw new InvalidQueryParameterException("maxPriceCents", "maxPriceCents must be between 0 and 100,000,000");
        }
        if (minPriceCents != null && maxPriceCents != null && minPriceCents > maxPriceCents) {
            throw new InvalidQueryParameterException("minPriceCents", "minPriceCents must not exceed maxPriceCents");
        }

        long startNanos = System.nanoTime();
        ProductCatalogueRepository.QueryResult result = repository.search(
                safeCategory,
                safeQuery,
                minPriceCents,
                maxPriceCents,
                inStockOnly,
                safeSortBy,
                safeSortDir,
                resolvedPage,
                resolvedSize
        );
        long elapsedNanos = System.nanoTime() - startNanos;

        return new PagedProductResponse(
                result.items(),
                resolvedPage,
                resolvedSize,
                result.totalItems(),
                result.totalPages(),
                safeSortBy,
                safeSortDir,
                elapsedNanos,
                roundMs(elapsedNanos)
        );
    }

    public Product getProductById(long id) {
        if (id < 1) {
            throw new InvalidQueryParameterException("id", "id must be a positive integer");
        }
        return repository.findById(id).orElseThrow(() -> new ProductNotFoundException(id));
    }

    public Product createProduct(CreateProductRequest request) {
        return repository.save(request);
    }

    public BenchmarkReport runBenchmarks() {
        List<BenchmarkReport.ScenarioTiming> scenarios = List.of(
                measureScenario("Full catalogue page 0 (size 20, sort id asc)", null, null, null, "id", "asc", 0, 20),
                measureScenario("Category + price cap (electronics <= $250)", "electronics", null, 25_000L, "priceCents", "asc", 0, 20),
                measureScenario("Text search + rating desc ('Acoustic')", null, "Acoustic", null, "rating", "desc", 0, 20),
                measureScenario("Deep pagination (page 400, size 20, sort price desc)", null, null, null, "priceCents", "desc", 400, 20)
        );

        long seedNanos = repository.getLastSeedDurationNanos();
        return new BenchmarkReport(
                repository.count(),
                seedNanos,
                roundMs(seedNanos),
                scenarios
        );
    }

    private BenchmarkReport.ScenarioTiming measureScenario(
            String label,
            String category,
            String query,
            Long maxPriceCents,
            String sortBy,
            String sortDir,
            int page,
            int size
    ) {
        long startNanos = System.nanoTime();
        ProductCatalogueRepository.QueryResult result = repository.search(
                category, query, null, maxPriceCents, null, sortBy, sortDir, page, size
        );
        long elapsedNanos = System.nanoTime() - startNanos;
        return new BenchmarkReport.ScenarioTiming(
                label,
                result.totalItems(),
                result.items().size(),
                elapsedNanos,
                roundMs(elapsedNanos)
        );
    }

    private double roundMs(long nanos) {
        return Math.round((nanos / 1_000_000.0) * 1000.0) / 1000.0;
    }
}
