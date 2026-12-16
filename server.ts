import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

interface FieldViolation {
  field: string;
  message: string;
}

class ApiError extends Error {
  status: number;
  fieldErrors: FieldViolation[];

  constructor(status: number, message: string, fieldErrors: FieldViolation[] = []) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const CATEGORIES = [
  'electronics',
  'home-office',
  'apparel',
  'audio',
  'kitchen',
  'outdoors',
  'accessories',
  'lighting',
] as const;

const BRANDS = [
  'NordicCraft',
  'Kestrel',
  'Vektor',
  'Atelier',
  'Solis',
  'Monolith',
  'Meridian',
  'Tactile',
] as const;

const ADJECTIVES = [
  'Precision',
  'Modular',
  'Anodized',
  'Compact',
  'Studio',
  'Acoustic',
  'Thermal',
  'Ergonomic',
  'Brushed',
  'Field',
] as const;

const NOUNS = [
  'Monitor Arm',
  'Mechanical Keyboard',
  'Desk Lamp',
  'Studio Speaker',
  'Pour-Over Kettle',
  'Insulated Flask',
  'Travel Pack',
  'USB-C Dock',
  'Wool Throw',
  'Task Chair',
  'DAC Amplifier',
  'Camp Lantern',
] as const;

const ALLOWED_SORT_FIELDS = new Set(['id', 'name', 'priceCents', 'rating', 'createdAt']);
const ALLOWED_SORT_DIRS = new Set(['asc', 'desc']);
const ALLOWED_CORS_METHODS = ['GET', 'POST', 'OPTIONS'];
const ALLOWED_CORS_HEADERS = ['Content-Type', 'Accept', 'X-Requested-With', 'X-Request-Id'];
const EXPOSED_CORS_HEADERS = ['X-Execution-Time-Ns', 'X-Execution-Time-Ms', 'Location'];

const CATEGORY_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,49}$/;
const SKU_REGEX = /^[A-Z0-9-]+$/;
const CREATE_CATEGORY_REGEX = /^[a-z0-9-]+$/;
const ALLOWED_CREATE_KEYS = new Set([
  'sku',
  'name',
  'category',
  'brand',
  'description',
  'priceCents',
  'stockQuantity',
  'rating',
]);

function containsUnsafeCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (
      code === 13 || // \r
      code === 10 || // \n
      code === 60 || // <
      code === 62 || // >
      code < 32 ||
      code === 127
    ) {
      return true;
    }
  }
  return false;
}

function resolveAllowedOrigins(): string[] {
  const raw = process.env.CATALOGUE_CORS_ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000';
  const origins = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (process.env.APP_URL) {
    const appOrigin = process.env.APP_URL.trim().replace(/\/+$/, '');
    if (appOrigin && !origins.includes(appOrigin)) {
      origins.push(appOrigin);
    }
  }

  for (const origin of origins) {
    if (origin === '*' || origin.includes('*')) {
      throw new Error('Wildcard CORS origins are prohibited; specify explicit origins only.');
    }
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`CORS origin must use http or https scheme: ${origin}`);
    }
  }
  return origins;
}

function generateProducts(count: number): Product[] {
  const baseMs = Date.parse('2026-01-01T00:00:00Z');
  const list: Product[] = new Array(count);
  for (let i = 1; i <= count; i++) {
    const category = CATEGORIES[(i - 1) % CATEGORIES.length];
    const brand = BRANDS[(i * 3) % BRANDS.length];
    const adj = ADJECTIVES[(i * 5) % ADJECTIVES.length];
    const noun = NOUNS[(i * 7) % NOUNS.length];
    const sku = `CAT-${String(i).padStart(5, '0')}`;
    const name = `${brand} ${adj} ${noun} #${i}`;
    const description = `Engineered ${category.replace('-', ' ')} edition featuring ${adj.toLowerCase()} build quality by ${brand} (Series ${(i % 40) + 1}).`;
    const priceCents = 1299 + ((i * 379) % 98000);
    const stockQuantity = i % 19 === 0 ? 0 : 1 + ((i * 13) % 240);
    const rawRating = 3.2 + ((i * 7) % 19) / 10;
    const rating = Math.min(5.0, Math.round(rawRating * 10) / 10);
    const createdAt = new Date(baseMs + i * 60_000).toISOString();

    list[i - 1] = {
      id: i,
      sku,
      name,
      category,
      brand,
      description,
      priceCents,
      stockQuantity,
      rating,
      createdAt,
    };
  }
  return list;
}

function searchCatalogue(
  products: Product[],
  params: {
    category: string | null;
    query: string | null;
    minPriceCents: number | null;
    maxPriceCents: number | null;
    inStockOnly: boolean;
    sortBy: string;
    sortDir: string;
    page: number;
    size: number;
  }
) {
  const q = params.query ? params.query.toLowerCase() : null;
  const filtered: Product[] = [];

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    if (params.category && p.category !== params.category) continue;
    if (params.minPriceCents !== null && p.priceCents < params.minPriceCents) continue;
    if (params.maxPriceCents !== null && p.priceCents > params.maxPriceCents) continue;
    if (params.inStockOnly && p.stockQuantity <= 0) continue;
    if (
      q &&
      !p.name.toLowerCase().includes(q) &&
      !p.sku.toLowerCase().includes(q) &&
      !p.brand.toLowerCase().includes(q) &&
      !p.description.toLowerCase().includes(q)
    ) {
      continue;
    }
    filtered.push(p);
  }

  const dirMultiplier = params.sortDir === 'desc' ? -1 : 1;
  filtered.sort((a, b) => {
    let cmp = 0;
    switch (params.sortBy) {
      case 'name':
        cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        break;
      case 'priceCents':
        cmp = a.priceCents - b.priceCents;
        break;
      case 'rating':
        cmp = a.rating - b.rating;
        break;
      case 'createdAt':
        cmp = a.createdAt.localeCompare(b.createdAt);
        break;
      default:
        cmp = a.id - b.id;
        break;
    }
    if (cmp !== 0) return cmp * dirMultiplier;
    return a.id - b.id;
  });

  const totalItems = filtered.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / params.size);
  const start = Math.min(params.page * params.size, filtered.length);
  const end = Math.min(start + params.size, filtered.length);

  return {
    items: filtered.slice(start, end),
    totalItems,
    totalPages,
  };
}

function parseStrictInt(raw: unknown, field: string, min: number, max: number, fallback: number): number {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw !== 'string' || !/^-?\d+$/.test(raw.trim())) {
    throw new ApiError(400, `Invalid integer value for parameter '${field}'`, [
      { field, message: 'must be a valid integer' },
    ]);
  }
  const num = Number.parseInt(raw.trim(), 10);
  if (num < min || num > max) {
    throw new ApiError(400, `${field} must be between ${min} and ${max}`, [
      { field, message: `must be between ${min} and ${max}` },
    ]);
  }
  return num;
}

function parseOptionalPrice(raw: unknown, field: string): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'string' || !/^-?\d+$/.test(raw.trim())) {
    throw new ApiError(400, `Invalid integer value for parameter '${field}'`, [
      { field, message: 'must be a valid integer in cents' },
    ]);
  }
  const num = Number.parseInt(raw.trim(), 10);
  if (num < 0 || num > 100_000_000) {
    throw new ApiError(400, `${field} must be between 0 and 100,000,000`, [
      { field, message: 'must be between 0 and 100,000,000' },
    ]);
  }
  return num;
}

async function startServer() {
  const allowedOrigins = resolveAllowedOrigins();
  const seedCount = Number.parseInt(process.env.CATALOGUE_SEED_COUNT || '10000', 10);

  const seedStartNs = process.hrtime.bigint();
  const products = generateProducts(seedCount);
  const seedDurationNanos = Number(process.hrtime.bigint() - seedStartNs);

  const byId = new Map<number, Product>();
  const skuSet = new Set<string>();
  let maxId = 0;
  for (const p of products) {
    byId.set(p.id, p);
    skuSet.add(p.sku);
    if (p.id > maxId) maxId = p.id;
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Handle malformed JSON cleanly without stack traces
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err) {
      res.status(400).json({
        timestamp: new Date().toISOString(),
        status: 400,
        error: 'Bad Request',
        message: 'Malformed JSON payload or unsupported property',
        path: req.originalUrl.split('?')[0],
        fieldErrors: [],
      });
      return;
    }
    next(err);
  });

  // Security headers, explicit CORS, and nanosecond timing on /api/**
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const startNs = process.hrtime.bigint();
    const originalJson = res.json.bind(res);

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');

    const originHeader = req.headers.origin;
    if (originHeader) {
      if (allowedOrigins.includes(originHeader)) {
        res.setHeader('Access-Control-Allow-Origin', originHeader);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', ALLOWED_CORS_METHODS.join(', '));
        res.setHeader('Access-Control-Allow-Headers', ALLOWED_CORS_HEADERS.join(', '));
        res.setHeader('Access-Control-Expose-Headers', EXPOSED_CORS_HEADERS.join(', '));
        res.setHeader('Access-Control-Max-Age', '3600');
      } else {
        if (req.method === 'OPTIONS') {
          res.status(403).json({
            timestamp: new Date().toISOString(),
            status: 403,
            error: 'Forbidden',
            message: 'CORS origin not permitted',
            path: req.originalUrl.split('?')[0],
            fieldErrors: [],
          });
          return;
        }
      }
    }

    if (req.method === 'OPTIONS') {
      const elapsedNs = Number(process.hrtime.bigint() - startNs);
      res.setHeader('X-Execution-Time-Ns', String(elapsedNs));
      res.setHeader('X-Execution-Time-Ms', (elapsedNs / 1_000_000).toFixed(3));
      res.status(200).end();
      return;
    }

    res.json = ((body: unknown) => {
      const elapsedNs = Number(process.hrtime.bigint() - startNs);
      res.setHeader('X-Execution-Time-Ns', String(elapsedNs));
      res.setHeader('X-Execution-Time-Ms', (elapsedNs / 1_000_000).toFixed(3));
      return originalJson(body);
    }) as Response['json'];

    next();
  });

  app.get('/api/v1/products', (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawCategory = typeof req.query.category === 'string' ? req.query.category : null;
      const rawQuery = typeof req.query.query === 'string' ? req.query.query : null;
      const rawSortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'id';
      const rawSortDir = typeof req.query.sortDir === 'string' ? req.query.sortDir : 'asc';

      let category: string | null = null;
      if (rawCategory && rawCategory.trim() !== '') {
        if (containsUnsafeCharacters(rawCategory)) {
          throw new ApiError(400, 'category contains forbidden control, CR/LF, or angle-bracket characters', [
            { field: 'category', message: 'must not contain CR/LF, control characters, or HTML angle brackets (< or >)' },
          ]);
        }
        const normalized = rawCategory.trim().toLowerCase();
        if (!CATEGORY_REGEX.test(normalized)) {
          throw new ApiError(400, 'category must be 1-50 alphanumeric or hyphen characters', [
            { field: 'category', message: 'must be 1-50 alphanumeric or hyphen characters' },
          ]);
        }
        category = normalized;
      }

      let query: string | null = null;
      if (rawQuery && rawQuery.trim() !== '') {
        if (containsUnsafeCharacters(rawQuery)) {
          throw new ApiError(400, 'query contains forbidden control, CR/LF, or angle-bracket characters', [
            { field: 'query', message: 'must not contain CR/LF, control characters, or HTML angle brackets (< or >)' },
          ]);
        }
        const trimmed = rawQuery.trim();
        if (trimmed.length > 100) {
          throw new ApiError(400, 'query must not exceed 100 characters', [
            { field: 'query', message: 'must not exceed 100 characters' },
          ]);
        }
        query = trimmed;
      }

      if (containsUnsafeCharacters(rawSortBy) || !ALLOWED_SORT_FIELDS.has(rawSortBy.trim())) {
        throw new ApiError(400, 'sortBy must be one of: id, name, priceCents, rating, createdAt', [
          { field: 'sortBy', message: 'must be one of: id, name, priceCents, rating, createdAt' },
        ]);
      }

      const sortDir = rawSortDir.trim().toLowerCase();
      if (containsUnsafeCharacters(rawSortDir) || !ALLOWED_SORT_DIRS.has(sortDir)) {
        throw new ApiError(400, "sortDir must be 'asc' or 'desc'", [
          { field: 'sortDir', message: "must be 'asc' or 'desc'" },
        ]);
      }

      const minPriceCents = parseOptionalPrice(req.query.minPriceCents, 'minPriceCents');
      const maxPriceCents = parseOptionalPrice(req.query.maxPriceCents, 'maxPriceCents');
      if (minPriceCents !== null && maxPriceCents !== null && minPriceCents > maxPriceCents) {
        throw new ApiError(400, 'minPriceCents must not exceed maxPriceCents', [
          { field: 'minPriceCents', message: 'must not exceed maxPriceCents' },
        ]);
      }

      const page = parseStrictInt(req.query.page, 'page', 0, 10000, 0);
      const size = parseStrictInt(req.query.size, 'size', 1, 100, 20);
      const inStockOnly = req.query.inStockOnly === 'true';

      const queryStartNs = process.hrtime.bigint();
      const result = searchCatalogue(products, {
        category,
        query,
        minPriceCents,
        maxPriceCents,
        inStockOnly,
        sortBy: rawSortBy.trim(),
        sortDir,
        page,
        size,
      });
      const elapsedNs = Number(process.hrtime.bigint() - queryStartNs);

      res.json({
        items: result.items,
        page,
        size,
        totalItems: result.totalItems,
        totalPages: result.totalPages,
        sortBy: rawSortBy.trim(),
        sortDir,
        executionTimeNanos: elapsedNs,
        executionTimeMs: Math.round((elapsedNs / 1_000_000) * 1000) / 1000,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/v1/products/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseStrictInt(req.params.id, 'id', 1, Number.MAX_SAFE_INTEGER, 0);
      const found = byId.get(id);
      if (!found) {
        throw new ApiError(404, `Product not found for id ${id}`);
      }
      res.json(found);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/v1/products', (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        throw new ApiError(400, 'Malformed JSON payload or unsupported property');
      }

      const body = req.body as Record<string, unknown>;
      for (const key of Object.keys(body)) {
        if (!ALLOWED_CREATE_KEYS.has(key)) {
          throw new ApiError(400, 'Malformed JSON payload or unsupported property', [
            { field: key, message: 'unsupported property' },
          ]);
        }
      }

      const violations: FieldViolation[] = [];

      const validateTextField = (
        key: string,
        min: number,
        max: number,
        pattern?: RegExp,
        patternMessage?: string
      ): string => {
        const val = body[key];
        if (typeof val !== 'string' || val.trim() === '') {
          violations.push({ field: key, message: `${key} is required` });
          return '';
        }
        if (containsUnsafeCharacters(val)) {
          violations.push({
            field: key,
            message: 'must not contain CR/LF, control characters, or HTML angle brackets (< or >)',
          });
          return '';
        }
        const trimmed = val.trim();
        if (trimmed.length < min || trimmed.length > max) {
          violations.push({ field: key, message: `${key} must be between ${min} and ${max} characters` });
          return '';
        }
        if (pattern && !pattern.test(trimmed)) {
          violations.push({ field: key, message: patternMessage || `${key} has invalid format` });
          return '';
        }
        return trimmed;
      };

      const sku = validateTextField('sku', 3, 32, SKU_REGEX, 'sku must contain only uppercase letters, digits, and hyphens');
      const name = validateTextField('name', 2, 120);
      const category = validateTextField(
        'category',
        2,
        50,
        CREATE_CATEGORY_REGEX,
        'category must be lowercase alphanumeric with hyphens'
      );
      const brand = validateTextField('brand', 2, 60);
      const description = validateTextField('description', 10, 500);

      const rawPrice = body.priceCents;
      let priceCents = 0;
      if (typeof rawPrice !== 'number' || !Number.isInteger(rawPrice) || rawPrice < 1 || rawPrice > 100_000_000) {
        violations.push({ field: 'priceCents', message: 'priceCents must be an integer between 1 and 100,000,000' });
      } else {
        priceCents = rawPrice;
      }

      const rawStock = body.stockQuantity;
      let stockQuantity = 0;
      if (typeof rawStock !== 'number' || !Number.isInteger(rawStock) || rawStock < 0 || rawStock > 1_000_000) {
        violations.push({ field: 'stockQuantity', message: 'stockQuantity must be an integer between 0 and 1,000,000' });
      } else {
        stockQuantity = rawStock;
      }

      let rating = 4.5;
      if (body.rating !== undefined && body.rating !== null) {
        if (typeof body.rating !== 'number' || Number.isNaN(body.rating) || body.rating < 0 || body.rating > 5) {
          violations.push({ field: 'rating', message: 'rating must be between 0.0 and 5.0' });
        } else {
          rating = Math.round(body.rating * 10) / 10;
        }
      }

      if (violations.length > 0) {
        throw new ApiError(400, 'Request body validation failed', violations);
      }

      if (skuSet.has(sku)) {
        throw new ApiError(409, `A product with SKU '${sku}' already exists`, [
          { field: 'sku', message: `A product with SKU '${sku}' already exists` },
        ]);
      }

      maxId += 1;
      const created: Product = {
        id: maxId,
        sku,
        name,
        category,
        brand,
        description,
        priceCents,
        stockQuantity,
        rating,
        createdAt: new Date().toISOString(),
      };
      products.push(created);
      byId.set(created.id, created);
      skuSet.add(created.sku);

      res.setHeader('Location', `/api/v1/products/${created.id}`);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/v1/catalogue/benchmarks', (_req: Request, res: Response) => {
    const runScenario = (
      name: string,
      opts: { category: string | null; query: string | null; maxPriceCents: number | null; sortBy: string; sortDir: string; page: number; size: number }
    ) => {
      const start = process.hrtime.bigint();
      const result = searchCatalogue(products, {
        ...opts,
        minPriceCents: null,
        inStockOnly: false,
      });
      const durationNanos = Number(process.hrtime.bigint() - start);
      return {
        name,
        matchedItems: result.totalItems,
        returnedItems: result.items.length,
        durationNanos,
        durationMs: Math.round((durationNanos / 1_000_000) * 1000) / 1000,
      };
    };

    const scenarios = [
      runScenario('Full catalogue page 0 (size 20, sort id asc)', {
        category: null,
        query: null,
        maxPriceCents: null,
        sortBy: 'id',
        sortDir: 'asc',
        page: 0,
        size: 20,
      }),
      runScenario('Category + price cap (electronics <= $250)', {
        category: 'electronics',
        query: null,
        maxPriceCents: 25000,
        sortBy: 'priceCents',
        sortDir: 'asc',
        page: 0,
        size: 20,
      }),
      runScenario("Text search + rating desc ('Acoustic')", {
        category: null,
        query: 'Acoustic',
        maxPriceCents: null,
        sortBy: 'rating',
        sortDir: 'desc',
        page: 0,
        size: 20,
      }),
      runScenario('Deep pagination (page 400, size 20, sort price desc)', {
        category: null,
        query: null,
        maxPriceCents: null,
        sortBy: 'priceCents',
        sortDir: 'desc',
        page: 400,
        size: 20,
      }),
    ];

    res.json({
      totalCatalogueRecords: products.length,
      seedDurationNanos,
      seedDurationMs: Math.round((seedDurationNanos / 1_000_000) * 1000) / 1000,
      scenarios,
      corsAllowlist: allowedOrigins,
    });
  });

  app.get('/api/v1/catalogue/cors-audit', (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawOrigin = typeof req.query.origin === 'string' ? req.query.origin : '';
      if (!rawOrigin || containsUnsafeCharacters(rawOrigin)) {
        throw new ApiError(400, 'origin query parameter is required and must not contain unsafe characters', [
          { field: 'origin', message: 'invalid origin value' },
        ]);
      }
      const trimmed = rawOrigin.trim();
      const isWildcard = trimmed === '*' || trimmed.includes('*');
      const allowed = !isWildcard && allowedOrigins.includes(trimmed);

      res.json({
        testedOrigin: trimmed,
        allowed,
        wildcardRejected: isWildcard,
        configuredOrigins: allowedOrigins,
        allowedMethods: ALLOWED_CORS_METHODS,
        allowedHeaders: ALLOWED_CORS_HEADERS,
        exposedHeaders: EXPOSED_CORS_HEADERS,
      });
    } catch (err) {
      next(err);
    }
  });

  // Global sanitized JSON error handler for /api/**
  app.use('/api', (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({
        timestamp: new Date().toISOString(),
        status: err.status,
        error: err.status === 400 ? 'Bad Request' : err.status === 404 ? 'Not Found' : err.status === 409 ? 'Conflict' : 'Error',
        message: err.message,
        path: req.originalUrl.split('?')[0],
        fieldErrors: err.fieldErrors,
      });
      return;
    }

    res.status(500).json({
      timestamp: new Date().toISOString(),
      status: 500,
      error: 'Internal Server Error',
      message: 'An unexpected internal error occurred',
      path: req.originalUrl.split('?')[0],
      fieldErrors: [],
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number.parseInt(process.env.PORT || '3000', 10);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Product Catalogue API & Workbench listening on http://0.0.0.0:${port}`);
  });
}

startServer();
