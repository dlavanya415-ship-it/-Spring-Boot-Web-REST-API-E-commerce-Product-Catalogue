package com.catalogue.service;

import com.catalogue.config.CatalogueProperties;
import com.catalogue.model.Product;
import com.catalogue.repository.ProductCatalogueRepository;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Component
public class ProductCatalogueSeeder {

    private static final Logger log = LoggerFactory.getLogger(ProductCatalogueSeeder.class);

    private static final String[] CATEGORIES = {
            "electronics", "home-office", "apparel", "audio",
            "kitchen", "outdoors", "accessories", "lighting"
    };

    private static final String[] BRANDS = {
            "NordicCraft", "Kestrel", "Vektor", "Atelier",
            "Solis", "Monolith", "Meridian", "Tactile"
    };

    private static final String[] ADJECTIVES = {
            "Precision", "Modular", "Anodized", "Compact", "Studio",
            "Acoustic", "Thermal", "Ergonomic", "Brushed", "Field"
    };

    private static final String[] NOUNS = {
            "Monitor Arm", "Mechanical Keyboard", "Desk Lamp", "Studio Speaker",
            "Pour-Over Kettle", "Insulated Flask", "Travel Pack", "USB-C Dock",
            "Wool Throw", "Task Chair", "DAC Amplifier", "Camp Lantern"
    };

    private static final Instant BASE_INSTANT = Instant.parse("2026-01-01T00:00:00Z");

    private final ProductCatalogueRepository repository;
    private final CatalogueProperties properties;

    public ProductCatalogueSeeder(ProductCatalogueRepository repository, CatalogueProperties properties) {
        this.repository = repository;
        this.properties = properties;
    }

    @PostConstruct
    public void seedOnStartup() {
        if (!properties.getSeed().isEnabled()) {
            return;
        }
        int targetCount = properties.getSeed().getCount();
        long startNanos = System.nanoTime();
        List<Product> batch = generateProducts(targetCount);
        long elapsedNanos = System.nanoTime() - startNanos;
        repository.replaceAll(batch, elapsedNanos);
        log.info("Seeded {} product records in {} ns ({} ms)",
                targetCount, elapsedNanos, String.format(Locale.ROOT, "%.3f", elapsedNanos / 1_000_000.0));
    }

    public List<Product> generateProducts(int count) {
        List<Product> products = new ArrayList<>(count);
        for (int i = 1; i <= count; i++) {
            String category = CATEGORIES[(i - 1) % CATEGORIES.length];
            String brand = BRANDS[(i * 3) % BRANDS.length];
            String adj = ADJECTIVES[(i * 5) % ADJECTIVES.length];
            String noun = NOUNS[(i * 7) % NOUNS.length];

            String sku = String.format(Locale.ROOT, "CAT-%05d", i);
            String name = brand + " " + adj + " " + noun + " #" + i;
            String description = "Engineered " + category.replace('-', ' ')
                    + " edition featuring " + adj.toLowerCase(Locale.ROOT)
                    + " build quality by " + brand + " (Series " + ((i % 40) + 1) + ").";
            long priceCents = 1299L + ((i * 379L) % 98000L);
            int stockQuantity = (i % 19 == 0) ? 0 : 1 + ((i * 13) % 240);
            double rating = 3.2 + (((i * 7) % 19) / 10.0);
            Instant createdAt = BASE_INSTANT.plusSeconds(i * 60L);

            products.add(new Product(
                    i,
                    sku,
                    name,
                    category,
                    brand,
                    description,
                    priceCents,
                    stockQuantity,
                    Math.min(5.0, Math.round(rating * 10.0) / 10.0),
                    createdAt
            ));
        }
        return products;
    }
}
