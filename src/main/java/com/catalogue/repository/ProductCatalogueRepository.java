package com.catalogue.repository;

import com.catalogue.dto.CreateProductRequest;
import com.catalogue.exception.DuplicateSkuException;
import com.catalogue.model.Product;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.ReentrantReadWriteLock;

@Repository
public class ProductCatalogueRepository {

    private final List<Product> orderedProducts = new ArrayList<>(10240);
    private final ConcurrentHashMap<Long, Product> byId = new ConcurrentHashMap<>(16384);
    private final ConcurrentHashMap<String, Long> idBySku = new ConcurrentHashMap<>(16384);
    private final AtomicLong idSequence = new AtomicLong(0);
    private final ReentrantReadWriteLock rwLock = new ReentrantReadWriteLock();

    private volatile long lastSeedDurationNanos = 0L;

    public long getLastSeedDurationNanos() {
        return lastSeedDurationNanos;
    }

    public int count() {
        rwLock.readLock().lock();
        try {
            return orderedProducts.size();
        } finally {
            rwLock.readLock().unlock();
        }
    }

    public void replaceAll(List<Product> products, long seedDurationNanos) {
        rwLock.writeLock().lock();
        try {
            orderedProducts.clear();
            byId.clear();
            idBySku.clear();
            long maxId = 0L;
            for (Product product : products) {
                orderedProducts.add(product);
                byId.put(product.id(), product);
                idBySku.put(product.sku(), product.id());
                if (product.id() > maxId) {
                    maxId = product.id();
                }
            }
            idSequence.set(maxId);
            lastSeedDurationNanos = seedDurationNanos;
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    public Optional<Product> findById(long id) {
        return Optional.ofNullable(byId.get(id));
    }

    public Product save(CreateProductRequest request) {
        rwLock.writeLock().lock();
        try {
            if (idBySku.containsKey(request.sku())) {
                throw new DuplicateSkuException(request.sku());
            }
            long id = idSequence.incrementAndGet();
            double rating = request.rating() != null ? Math.round(request.rating() * 10.0) / 10.0 : 4.5;
            Product created = new Product(
                    id,
                    request.sku().trim(),
                    request.name().trim(),
                    request.category().trim(),
                    request.brand().trim(),
                    request.description().trim(),
                    request.priceCents(),
                    request.stockQuantity(),
                    rating,
                    Instant.now()
            );
            orderedProducts.add(created);
            byId.put(id, created);
            idBySku.put(created.sku(), id);
            return created;
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    public QueryResult search(
            String category,
            String query,
            Long minPriceCents,
            Long maxPriceCents,
            Boolean inStockOnly,
            String sortBy,
            String sortDir,
            int page,
            int size
    ) {
        String normalizedQuery = query != null ? query.toLowerCase(Locale.ROOT) : null;
        boolean requireInStock = Boolean.TRUE.equals(inStockOnly);

        List<Product> filtered;
        rwLock.readLock().lock();
        try {
            filtered = new ArrayList<>(Math.min(orderedProducts.size(), 1024));
            for (Product product : orderedProducts) {
                if (category != null && !product.category().equals(category)) {
                    continue;
                }
                if (minPriceCents != null && product.priceCents() < minPriceCents) {
                    continue;
                }
                if (maxPriceCents != null && product.priceCents() > maxPriceCents) {
                    continue;
                }
                if (requireInStock && product.stockQuantity() <= 0) {
                    continue;
                }
                if (normalizedQuery != null && !matchesQuery(product, normalizedQuery)) {
                    continue;
                }
                filtered.add(product);
            }
        } finally {
            rwLock.readLock().unlock();
        }

        Comparator<Product> comparator = buildComparator(sortBy, sortDir);
        filtered.sort(comparator);

        long totalItems = filtered.size();
        int totalPages = totalItems == 0 ? 0 : (int) Math.ceil((double) totalItems / size);
        int fromIndex = Math.min(page * size, filtered.size());
        int toIndex = Math.min(fromIndex + size, filtered.size());

        List<Product> pageItems = List.copyOf(filtered.subList(fromIndex, toIndex));
        return new QueryResult(pageItems, totalItems, totalPages);
    }

    private boolean matchesQuery(Product product, String q) {
        return product.name().toLowerCase(Locale.ROOT).contains(q)
                || product.sku().toLowerCase(Locale.ROOT).contains(q)
                || product.brand().toLowerCase(Locale.ROOT).contains(q)
                || product.description().toLowerCase(Locale.ROOT).contains(q);
    }

    private Comparator<Product> buildComparator(String sortBy, String sortDir) {
        Comparator<Product> base = switch (sortBy) {
            case "name" -> Comparator.comparing(Product::name, String.CASE_INSENSITIVE_ORDER);
            case "priceCents" -> Comparator.comparingLong(Product::priceCents);
            case "rating" -> Comparator.comparingDouble(Product::rating);
            case "createdAt" -> Comparator.comparing(Product::createdAt);
            default -> Comparator.comparingLong(Product::id);
        };
        if ("desc".equals(sortDir)) {
            base = base.reversed();
        }
        return base.thenComparingLong(Product::id);
    }

    public record QueryResult(List<Product> items, long totalItems, int totalPages) {
    }
}
