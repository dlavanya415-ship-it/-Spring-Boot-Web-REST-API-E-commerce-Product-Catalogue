package com.catalogue.controller;

import com.catalogue.dto.BenchmarkReport;
import com.catalogue.dto.CreateProductRequest;
import com.catalogue.dto.PagedProductResponse;
import com.catalogue.model.Product;
import com.catalogue.service.ProductCatalogueService;
import com.catalogue.validation.SafeText;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;

@RestController
@RequestMapping("/api/v1")
public class ProductController {

    private final ProductCatalogueService service;

    public ProductController(ProductCatalogueService service) {
        this.service = service;
    }

    @GetMapping("/products")
    public ResponseEntity<PagedProductResponse> listProducts(
            @RequestParam(required = false) @Size(max = 50) @SafeText String category,
            @RequestParam(required = false) @Size(max = 100) @SafeText String query,
            @RequestParam(required = false) @Min(0) @Max(100_000_000L) Long minPriceCents,
            @RequestParam(required = false) @Min(0) @Max(100_000_000L) Long maxPriceCents,
            @RequestParam(required = false) Boolean inStockOnly,
            @RequestParam(defaultValue = "id") @Size(max = 20) @SafeText String sortBy,
            @RequestParam(defaultValue = "asc") @Size(max = 10) @SafeText String sortDir,
            @RequestParam(defaultValue = "0") @Min(0) @Max(10000) Integer page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) Integer size
    ) {
        PagedProductResponse response = service.listProducts(
                category,
                query,
                minPriceCents,
                maxPriceCents,
                inStockOnly,
                sortBy,
                sortDir,
                page,
                size
        );
        return ResponseEntity.ok(response);
    }

    @GetMapping("/products/{id}")
    public ResponseEntity<Product> getProduct(@PathVariable @Min(1) long id) {
        return ResponseEntity.ok(service.getProductById(id));
    }

    @PostMapping("/products")
    public ResponseEntity<Product> createProduct(@Valid @RequestBody CreateProductRequest request) {
        Product created = service.createProduct(request);
        URI location = ServletUriComponentsBuilder
                .fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @GetMapping("/catalogue/benchmarks")
    public ResponseEntity<BenchmarkReport> getBenchmarks() {
        return ResponseEntity.ok(service.runBenchmarks());
    }
}
