package com.catalogue.validation;

import com.catalogue.exception.InvalidQueryParameterException;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

@Component
public class InputSanitizationService {

    private static final Pattern CATEGORY_PATTERN = Pattern.compile("^[a-zA-Z0-9][a-zA-Z0-9\\-]{0,49}$");
    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "name", "priceCents", "rating", "createdAt");
    private static final Set<String> ALLOWED_SORT_DIRS = Set.of("asc", "desc");

    public String validateOptionalCategory(String category) {
        if (category == null || category.isBlank()) {
            return null;
        }
        if (SafeTextValidator.containsUnsafeCharacters(category)) {
            throw new InvalidQueryParameterException("category", "category contains forbidden control, CR/LF, or angle-bracket characters");
        }
        String normalized = category.trim().toLowerCase(Locale.ROOT);
        if (normalized.length() > 50 || !CATEGORY_PATTERN.matcher(normalized).matches()) {
            throw new InvalidQueryParameterException("category", "category must be 1-50 alphanumeric or hyphen characters");
        }
        return normalized;
    }

    public String validateOptionalQuery(String query) {
        if (query == null || query.isBlank()) {
            return null;
        }
        if (SafeTextValidator.containsUnsafeCharacters(query)) {
            throw new InvalidQueryParameterException("query", "query contains forbidden control, CR/LF, or angle-bracket characters");
        }
        String trimmed = query.trim();
        if (trimmed.length() > 100) {
            throw new InvalidQueryParameterException("query", "query must not exceed 100 characters");
        }
        return trimmed;
    }

    public String validateSortBy(String sortBy) {
        if (sortBy == null || sortBy.isBlank()) {
            return "id";
        }
        if (SafeTextValidator.containsUnsafeCharacters(sortBy)) {
            throw new InvalidQueryParameterException("sortBy", "sortBy contains forbidden characters");
        }
        String trimmed = sortBy.trim();
        if (!ALLOWED_SORT_FIELDS.contains(trimmed)) {
            throw new InvalidQueryParameterException("sortBy", "sortBy must be one of: id, name, priceCents, rating, createdAt");
        }
        return trimmed;
    }

    public String validateSortDir(String sortDir) {
        if (sortDir == null || sortDir.isBlank()) {
            return "asc";
        }
        if (SafeTextValidator.containsUnsafeCharacters(sortDir)) {
            throw new InvalidQueryParameterException("sortDir", "sortDir contains forbidden characters");
        }
        String normalized = sortDir.trim().toLowerCase(Locale.ROOT);
        if (!ALLOWED_SORT_DIRS.contains(normalized)) {
            throw new InvalidQueryParameterException("sortDir", "sortDir must be 'asc' or 'desc'");
        }
        return normalized;
    }
}
