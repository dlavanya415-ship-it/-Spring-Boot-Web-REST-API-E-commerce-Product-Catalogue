import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  AlertCircle,
} from 'lucide-react';
import type { ApiErrorResponse, PagedProductResponse, ResponseTimingMeta } from '../types';

const CATEGORIES = [
  'all',
  'electronics',
  'home-office',
  'apparel',
  'audio',
  'kitchen',
  'outdoors',
  'accessories',
  'lighting',
] as const;

const SORT_FIELDS = [
  { value: 'id', label: 'ID' },
  { value: 'priceCents', label: 'Price' },
  { value: 'rating', label: 'Rating' },
  { value: 'name', label: 'Name' },
  { value: 'createdAt', label: 'Created At' },
] as const;

interface CatalogueExplorerProps {
  refreshTrigger: number;
  onSelectCreate: () => void;
}

export function CatalogueExplorer({ refreshTrigger, onSelectCreate }: CatalogueExplorerProps) {
  const [category, setCategory] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [maxPriceDollars, setMaxPriceDollars] = useState<string>('');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>('id');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState<number>(0);
  const [size, setSize] = useState<number>(20);

  const [data, setData] = useState<PagedProductResponse | null>(null);
  const [apiError, setApiError] = useState<ApiErrorResponse | null>(null);
  const [timingMeta, setTimingMeta] = useState<ResponseTimingMeta | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    const params = new URLSearchParams();
    if (category !== 'all') params.set('category', category);
    if (debouncedQuery.trim() !== '') params.set('query', debouncedQuery);
    if (maxPriceDollars.trim() !== '') {
      const parsed = Number(maxPriceDollars);
      if (!Number.isNaN(parsed)) {
        params.set('maxPriceCents', String(Math.round(parsed * 100)));
      }
    }
    if (inStockOnly) params.set('inStockOnly', 'true');
    params.set('sortBy', sortBy);
    params.set('sortDir', sortDir);
    params.set('page', String(page));
    params.set('size', String(size));

    const requestUrl = `/api/v1/products?${params.toString()}`;
    try {
      const res = await fetch(requestUrl);
      const headerTimeNs = res.headers.get('X-Execution-Time-Ns');
      const headerTimeMs = res.headers.get('X-Execution-Time-Ms');
      setTimingMeta({
        httpStatus: res.status,
        headerTimeNs,
        headerTimeMs,
        requestUrl,
      });

      const json = await res.json();
      if (!res.ok) {
        setApiError(json as ApiErrorResponse);
        setData(null);
      } else {
        setData(json as PagedProductResponse);
      }
    } catch {
      setApiError({
        timestamp: new Date().toISOString(),
        status: 500,
        error: 'Network Error',
        message: 'Unable to reach product catalogue endpoint',
        path: '/api/v1/products',
        fieldErrors: [],
      });
    } finally {
      setLoading(false);
    }
  }, [category, debouncedQuery, maxPriceDollars, inStockOnly, sortBy, sortDir, page, size, refreshTrigger]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleReset = () => {
    setCategory('all');
    setQuery('');
    setDebouncedQuery('');
    setMaxPriceDollars('');
    setInStockOnly(false);
    setSortBy('id');
    setSortDir('asc');
    setPage(0);
    setSize(20);
  };

  const formatDollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  return (
    <div className="space-y-6">
      {/* Live Request Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500">Matched Catalogue Records</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {data ? data.totalItems.toLocaleString() : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Query Filter + Sort Time</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {data ? `${data.executionTimeMs.toFixed(3)} ms` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">HTTP Timing Header</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {timingMeta?.headerTimeMs ? `${timingMeta.headerTimeMs} ms` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Page Window</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {data ? `${data.page + 1} / ${Math.max(1, data.totalPages)}` : '—'}
            </p>
          </div>
        </div>
        {timingMeta && (
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-mono truncate max-w-full">
              GET {timingMeta.requestUrl}
            </span>
            <span className="font-mono tabular-nums shrink-0">
              HTTP {timingMeta.httpStatus} · X-Execution-Time-Ns: {timingMeta.headerTimeNs ?? 'n/a'}
            </span>
          </div>
        )}
      </div>

      {/* Filter & Sort Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setPage(0);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat === 'all' ? 'All Categories' : cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label htmlFor="catalogue-search" className="block text-xs font-medium text-slate-600 mb-1">
              Search SKU, name, brand, or description
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="catalogue-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Acoustic, CAT-00420, NordicCraft"
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="max-price" className="block text-xs font-medium text-slate-600 mb-1">
              Max Price (USD)
            </label>
            <input
              id="max-price"
              type="number"
              min="0"
              step="1"
              value={maxPriceDollars}
              onChange={(e) => {
                setMaxPriceDollars(e.target.value);
                setPage(0);
              }}
              placeholder="Any"
              className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="sort-by" className="block text-xs font-medium text-slate-600 mb-1">
              Sort By
            </label>
            <select
              id="sort-by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(0);
              }}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {SORT_FIELDS.map((field) => (
                <option key={field.value} value={field.value}>
                  {field.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="page-size" className="block text-xs font-medium text-slate-600 mb-1">
              Page Size
            </label>
            <select
              id="page-size"
              value={size}
              onChange={(e) => {
                setSize(Number(e.target.value));
                setPage(0);
              }}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {[10, 20, 50, 100].map((val) => (
                <option key={val} value={val}>
                  {val} rows
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              className="h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowDownUp className="w-3.5 h-3.5" />
              {sortDir.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset filters"
              className="h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => {
                setInStockOnly(e.target.checked);
                setPage(0);
              }}
              className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            In-stock items only
          </label>
          <span className="text-xs text-slate-500">
            Validates CR/LF, control chars, and &lt; &gt; angle brackets server-side
          </span>
        </div>
      </div>

      {/* API Error Banner */}
      {apiError && (
        <div className="bg-white border border-red-300 rounded-lg p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
                <span>HTTP {apiError.status}</span>
                <span aria-hidden="true">·</span>
                <span>{apiError.error}</span>
              </div>
              <p className="text-sm text-slate-700">{apiError.message}</p>
              {apiError.fieldErrors.length > 0 && (
                <ul className="text-xs font-mono text-red-700 space-y-1">
                  {apiError.fieldErrors.map((fe, idx) => (
                    <li key={`${fe.field}-${idx}`}>
                      {fe.field}: {fe.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* High-Density Data Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4 w-20">ID</th>
                <th className="py-2.5 px-4 w-32">SKU</th>
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4 w-32">Category</th>
                <th className="py-2.5 px-4 w-28 text-right">Price</th>
                <th className="py-2.5 px-4 w-28 text-right">Stock</th>
                <th className="py-2.5 px-4 w-24 text-right">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading && (
                <>
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <tr key={idx} className="h-11">
                      <td className="px-4"><div className="h-3.5 w-10 bg-slate-100 rounded animate-pulse" /></td>
                      <td className="px-4"><div className="h-3.5 w-20 bg-slate-100 rounded animate-pulse" /></td>
                      <td className="px-4"><div className="h-3.5 w-64 bg-slate-100 rounded animate-pulse" /></td>
                      <td className="px-4"><div className="h-3.5 w-20 bg-slate-100 rounded animate-pulse" /></td>
                      <td className="px-4"><div className="h-3.5 w-14 ml-auto bg-slate-100 rounded animate-pulse" /></td>
                      <td className="px-4"><div className="h-3.5 w-12 ml-auto bg-slate-100 rounded animate-pulse" /></td>
                      <td className="px-4"><div className="h-3.5 w-10 ml-auto bg-slate-100 rounded animate-pulse" /></td>
                    </tr>
                  ))}
                </>
              )}

              {!loading && data && data.items.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center">
                    <p className="text-sm font-medium text-slate-900">No products match the active filter criteria</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Adjust the search query, category, or price ceiling, or create a new record.
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleReset}
                        className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                      >
                        Clear Filters
                      </button>
                      <button
                        type="button"
                        onClick={onSelectCreate}
                        className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                      >
                        Create Product
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {!loading &&
                data &&
                data.items.map((item) => (
                  <tr key={item.id} className="h-11 hover:bg-slate-50 transition-colors">
                    <td className="px-4 font-mono tabular-nums text-xs text-slate-500">{item.id}</td>
                    <td className="px-4 font-mono tabular-nums text-xs font-medium text-slate-700">{item.sku}</td>
                    <td className="px-4">
                      <div className="font-medium text-slate-900 truncate max-w-md">{item.name}</div>
                      <div className="text-xs text-slate-500 truncate max-w-md">
                        {item.brand} · {item.description}
                      </div>
                    </td>
                    <td className="px-4 text-xs text-slate-600 whitespace-nowrap">{item.category}</td>
                    <td className="px-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                      {formatDollars(item.priceCents)}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums text-xs">
                      {item.stockQuantity === 0 ? (
                        <span className="text-red-600 font-medium">Out (0)</span>
                      ) : (
                        <span className="text-emerald-700 font-medium">{item.stockQuantity} in stock</span>
                      )}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                      {item.rating.toFixed(1)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {data && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span className="tabular-nums">
              Showing page {data.page + 1} of {Math.max(1, data.totalPages)} · {data.totalItems.toLocaleString()} total matches
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 0 || loading}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="px-3 py-1.5 inline-flex items-center gap-1 font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </button>
              <button
                type="button"
                disabled={loading || page + 1 >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 inline-flex items-center gap-1 font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
