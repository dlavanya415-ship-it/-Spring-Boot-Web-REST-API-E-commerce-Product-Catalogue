import { FormEvent, useState } from 'react';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import type { ApiErrorResponse, CorsAuditResult, Product } from '../types';

interface ValidationAndCorsLabProps {
  onProductCreated: () => void;
}

export function ValidationAndCorsLab({ onProductCreated }: ValidationAndCorsLabProps) {
  const [sku, setSku] = useState('CAT-NEW-10001');
  const [name, setName] = useState('NordicCraft Reference Desk Monitor');
  const [category, setCategory] = useState('electronics');
  const [brand, setBrand] = useState('NordicCraft');
  const [description, setDescription] = useState(
    'Calibrated 27-inch studio display engineered for color-accurate product photography.'
  );
  const [priceCents, setPriceCents] = useState('64900');
  const [stockQuantity, setStockQuantity] = useState('24');
  const [rating, setRating] = useState('4.8');

  const [submitting, setSubmitting] = useState(false);
  const [lastStatus, setLastStatus] = useState<number | null>(null);
  const [lastTimingNs, setLastTimingNs] = useState<string | null>(null);
  const [createdProduct, setCreatedProduct] = useState<Product | null>(null);
  const [errorResponse, setErrorResponse] = useState<ApiErrorResponse | null>(null);

  const [probeOutput, setProbeOutput] = useState<{
    label: string;
    status: number;
    timingNs: string | null;
    body: unknown;
  } | null>(null);

  const [corsOriginInput, setCorsOriginInput] = useState('http://localhost:3000');
  const [corsAudit, setCorsAudit] = useState<CorsAuditResult | null>(null);
  const [corsError, setCorsError] = useState<string | null>(null);

  const submitPayload = async (rawPayload: unknown) => {
    setSubmitting(true);
    setCreatedProduct(null);
    setErrorResponse(null);
    try {
      const res = await fetch('/api/v1/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rawPayload),
      });
      setLastStatus(res.status);
      setLastTimingNs(res.headers.get('X-Execution-Time-Ns'));
      const json = await res.json();
      if (res.ok) {
        setCreatedProduct(json as Product);
        onProductCreated();
      } else {
        setErrorResponse(json as ApiErrorResponse);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitPayload({
      sku,
      name,
      category,
      brand,
      description,
      priceCents: Number(priceCents),
      stockQuantity: Number(stockQuantity),
      rating: Number(rating),
    });
  };

  const runSecurityProbe = async (label: string, requestFn: () => Promise<Response>) => {
    const res = await requestFn();
    const body = await res.json();
    setProbeOutput({
      label,
      status: res.status,
      timingNs: res.headers.get('X-Execution-Time-Ns'),
      body,
    });
  };

  const runCorsAudit = async (e: FormEvent) => {
    e.preventDefault();
    setCorsError(null);
    setCorsAudit(null);
    const res = await fetch(`/api/v1/catalogue/cors-audit?origin=${encodeURIComponent(corsOriginInput)}`);
    const json = await res.json();
    if (!res.ok) {
      setCorsError((json as ApiErrorResponse).message);
    } else {
      setCorsAudit(json as CorsAuditResult);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: POST /api/v1/products Form */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Create Product Record</h2>
          <p className="mt-1 text-xs text-slate-500">
            Submits a validated DTO to POST /api/v1/products enforcing @SafeText, numeric bounds, and SKU uniqueness.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sku-input" className="block text-xs font-medium text-slate-700 mb-1">
                SKU (Uppercase, digits, hyphens)
              </label>
              <input
                id="sku-input"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="category-input" className="block text-xs font-medium text-slate-700 mb-1">
                Category (Lowercase slug)
              </label>
              <input
                id="category-input"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="name-input" className="block text-xs font-medium text-slate-700 mb-1">
                Product Name
              </label>
              <input
                id="name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="brand-input" className="block text-xs font-medium text-slate-700 mb-1">
                Brand
              </label>
              <input
                id="brand-input"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="desc-input" className="block text-xs font-medium text-slate-700 mb-1">
              Description (10–500 chars, no HTML angle brackets)
            </label>
            <textarea
              id="desc-input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor="price-input" className="block text-xs font-medium text-slate-700 mb-1">
                Price (Cents)
              </label>
              <input
                id="price-input"
                type="number"
                value={priceCents}
                onChange={(e) => setPriceCents(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="stock-input" className="block text-xs font-medium text-slate-700 mb-1">
                Stock Quantity
              </label>
              <input
                id="stock-input"
                type="number"
                value={stockQuantity}
                onChange={(e) => setStockQuantity(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label htmlFor="rating-input" className="block text-xs font-medium text-slate-700 mb-1">
                Rating (0.0–5.0)
              </label>
              <input
                id="rating-input"
                type="number"
                step="0.1"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Valid Product'}
            </button>
            <button
              type="button"
              onClick={() => setSku(`CAT-NEW-${Math.floor(10000 + Math.random() * 89999)}`)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
            >
              Generate Fresh SKU
            </button>
          </div>
        </form>

        {(createdProduct || errorResponse) && (
          <div className="pt-4 border-t border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                {createdProduct ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600" />
                )}
                HTTP {lastStatus}
              </span>
              <span className="text-slate-500 tabular-nums">
                X-Execution-Time-Ns: {lastTimingNs ?? 'n/a'}
              </span>
            </div>
            <pre className="p-3 bg-slate-950 text-slate-100 text-xs font-mono rounded-md overflow-x-auto">
              {JSON.stringify(createdProduct || errorResponse, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Right: Security Edge-Case Probes & Explicit CORS Checker */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-slate-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Input Validation & Edge-Case Probes</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Test live server-side rejection of CR/LF headers, angle brackets, out-of-range bounds, and unknown properties.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                runSecurityProbe('CR/LF Injection in Query', () =>
                  fetch('/api/v1/products?query=lamp%0d%0aX-Injected:%20true')
                )
              }
              className="px-3 py-2 text-left text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              Test CR/LF Query Injection
            </button>
            <button
              type="button"
              onClick={() =>
                runSecurityProbe('HTML Angle-Bracket Query', () =>
                  fetch('/api/v1/products?query=' + encodeURIComponent('<script>alert(1)</script>'))
                )
              }
              className="px-3 py-2 text-left text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              Test &lt;script&gt; Angle Brackets
            </button>
            <button
              type="button"
              onClick={() =>
                runSecurityProbe('Out-of-Range Page Size (500)', () =>
                  fetch('/api/v1/products?page=-1&size=500')
                )
              }
              className="px-3 py-2 text-left text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              Test Out-of-Range Bounds
            </button>
            <button
              type="button"
              onClick={() =>
                runSecurityProbe('Unknown Property in POST Body', () =>
                  fetch('/api/v1/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      sku: 'CAT-PROBE-1',
                      name: 'Probe Item',
                      category: 'electronics',
                      brand: 'Vektor',
                      description: 'Testing strict Jackson fail-on-unknown-properties rejection.',
                      priceCents: 1900,
                      stockQuantity: 5,
                      isAdminOverride: true,
                    }),
                  })
                )
              }
              className="px-3 py-2 text-left text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              Test Unknown JSON Field
            </button>
          </div>

          {probeOutput && (
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-red-700 font-medium">
                  {probeOutput.label} · HTTP {probeOutput.status}
                </span>
                <span className="text-slate-500 tabular-nums">
                  {probeOutput.timingNs ? `${probeOutput.timingNs} ns` : ''}
                </span>
              </div>
              <pre className="p-3 bg-slate-950 text-slate-100 text-xs font-mono rounded-md overflow-x-auto max-h-56">
                {JSON.stringify(probeOutput.body, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Explicit CORS Allowlist Tester */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Explicit CORS Policy Audit</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Verify an origin against the externalized non-wildcard CORS allowlist.
            </p>
          </div>

          <form onSubmit={runCorsAudit} className="flex items-center gap-2">
            <input
              type="text"
              value={corsOriginInput}
              onChange={(e) => setCorsOriginInput(e.target.value)}
              placeholder="https://example.com or *"
              className="flex-1 h-10 px-3 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <button
              type="submit"
              className="h-10 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Check Origin
            </button>
          </form>

          {corsError && <p className="text-xs text-red-600 font-medium">{corsError}</p>}

          {corsAudit && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs">
              <div className="flex items-center gap-2 font-medium">
                {corsAudit.allowed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700">Origin Allowed</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-red-600" />
                    <span className="text-red-700">
                      {corsAudit.wildcardRejected ? 'Wildcard (*) Forbidden' : 'Origin Rejected (403 on Preflight)'}
                    </span>
                  </>
                )}
              </div>
              <div className="text-slate-600 font-mono space-y-1">
                <div>Allowlist: {corsAudit.configuredOrigins.join(', ')}</div>
                <div>Methods: {corsAudit.allowedMethods.join(', ')}</div>
                <div>Exposed: {corsAudit.exposedHeaders.join(', ')}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
