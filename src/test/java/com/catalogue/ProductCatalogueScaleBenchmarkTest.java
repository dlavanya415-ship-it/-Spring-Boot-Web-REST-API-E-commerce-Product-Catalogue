package com.catalogue;

import com.catalogue.dto.BenchmarkReport;
import com.catalogue.dto.PagedProductResponse;
import com.catalogue.repository.ProductCatalogueRepository;
import com.catalogue.service.ProductCatalogueSeeder;
import com.catalogue.service.ProductCatalogueService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.Locale;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class ProductCatalogueScaleBenchmarkTest {

    @Autowired
    private ProductCatalogueRepository repository;

    @Autowired
    private ProductCatalogueSeeder seeder;

    @Autowired
    private ProductCatalogueService service;

    @Test
    void seedsAndQueriesTenThousandProductsWithMeasuredNanoTimings() {
        assertTrue(repository.count() >= 10_000, "Startup catalogue must hold at least 10,000 records");

        long seedStartNanos = System.nanoTime();
        var generated = seeder.generateProducts(10_000);
        long seedDurationNanos = System.nanoTime() - seedStartNanos;
        assertEquals(10_000, generated.size());
        assertTrue(seedDurationNanos > 0);

        long queryStartNanos = System.nanoTime();
        PagedProductResponse filtered = service.listProducts(
                "electronics",
                null,
                null,
                30_000L,
                true,
                "priceCents",
                "asc",
                0,
                50
        );
        long queryDurationNanos = System.nanoTime() - queryStartNanos;

        assertTrue(filtered.totalItems() > 0);
        assertTrue(filtered.items().size() <= 50);
        assertTrue(filtered.executionTimeNanos() > 0);

        BenchmarkReport report = service.runBenchmarks();
        assertTrue(report.totalCatalogueRecords() >= 10_000);
        assertEquals(4, report.scenarios().size());

        System.out.printf(
                Locale.ROOT,
                "Scale Benchmark | Records=%d | Seed=%.3f ms (%d ns) | Filter+Sort=%.3f ms (%d ns)%n",
                report.totalCatalogueRecords(),
                seedDurationNanos / 1_000_000.0,
                seedDurationNanos,
                queryDurationNanos / 1_000_000.0,
                queryDurationNanos
        );
    }
}
