package com.catalogue.dto;

import java.util.List;

public record BenchmarkReport(
        int totalCatalogueRecords,
        long seedDurationNanos,
        double seedDurationMs,
        List<ScenarioTiming> scenarios
) {
    public record ScenarioTiming(
            String name,
            long matchedItems,
            int returnedItems,
            long durationNanos,
            double durationMs
    ) {
    }
}
