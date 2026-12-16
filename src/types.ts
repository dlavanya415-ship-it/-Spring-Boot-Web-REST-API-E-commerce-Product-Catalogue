export interface Product {
  id: number;
  sku: string;
  name: string;
  category: string;
  brand: string;
  description: string;
  priceCents: number;
  stockQuantity: number;
  rating: number;
  createdAt: string;
}

export interface PagedProductResponse {
  items: Product[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
  sortBy: string;
  sortDir: string;
  executionTimeNanos: number;
  executionTimeMs: number;
}

export interface FieldViolation {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors: FieldViolation[];
}

export interface ScenarioTiming {
  name: string;
  matchedItems: number;
  returnedItems: number;
  durationNanos: number;
  durationMs: number;
}

export interface BenchmarkReport {
  totalCatalogueRecords: number;
  seedDurationNanos: number;
  seedDurationMs: number;
  scenarios: ScenarioTiming[];
  corsAllowlist?: string[];
}

export interface CorsAuditResult {
  testedOrigin: string;
  allowed: boolean;
  wildcardRejected: boolean;
  configuredOrigins: string[];
  allowedMethods: string[];
  allowedHeaders: string[];
  exposedHeaders: string[];
}

export interface ResponseTimingMeta {
  httpStatus: number;
  headerTimeNs: string | null;
  headerTimeMs: string | null;
  requestUrl: string;
}
