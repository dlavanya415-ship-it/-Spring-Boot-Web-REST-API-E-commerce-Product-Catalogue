import { useCallback, useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import type { BenchmarkReport } from '../types';

export function ScaleBenchmarksView() {
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [headerTimeNs, setHeaderTimeNs] = useState<string | null>(null);

  const runBenchmark = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/catalogue/benchmarks');
      setHeaderTimeNs(res.headers.get('X-Execution-Time-Ns'));
      if (res.ok) {
        const json = (await res.json()) as BenchmarkReport;
        setReport(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runBenchmark();
  }, [runBenchmark]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">10,000-Record Execution Benchmarks</h2>
            <p className="mt-1 text-xs text-slate-500">
              Live nanosecond timings captured via high-resolution monotonic clock (System.nanoTime() in Spring Boot / hrtime.bigint() in preview parity).
            </p>
          </div>
          <button
            type="button"
            onClick={runBenchmark}
            disabled={loading}
            className="px-4 py-2 inline-flex items-center gap-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {loading ? 'Measuring...' : 'Re-Run Live Suite'}
          </button>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500">Active Catalogue Size</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {report ? report.totalCatalogueRecords.toLocaleString() : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Startup Seed Duration</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {report ? `${report.seedDurationMs.toFixed(3)} ms` : '—'}
            </p>
            <p className="mt-0.5 text-xs font-mono text-slate-400 tabular-nums">
              {report ? `${report.seedDurationNanos.toLocaleString()} ns` : ''}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Benchmark HTTP Roundtrip</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {headerTimeNs ? `${(Number(headerTimeNs) / 1_000_000).toFixed(3)} ms` : '—'}
            </p>
            <p className="mt-0.5 text-xs font-mono text-slate-400 tabular-nums">
              {headerTimeNs ? `${Number(headerTimeNs).toLocaleString()} ns` : ''}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Query Scenario Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-6">Scenario</th>
                <th className="py-2.5 px-4 text-right">Matched</th>
                <th className="py-2.5 px-4 text-right">Returned</th>
                <th className="py-2.5 px-4 text-right">Duration (ns)</th>
                <th className="py-2.5 px-6 text-right">Duration (ms)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading && (
                <tr>
                  <td colSpan={5} className="py-8 px-6 text-center text-xs text-slate-500">
                    Executing 10,000-record benchmark suite...
                  </td>
                </tr>
              )}
              {!loading &&
                report &&
                report.scenarios.map((sc) => (
                  <tr key={sc.name} className="h-11 hover:bg-slate-50">
                    <td className="px-6 font-medium text-slate-900">{sc.name}</td>
                    <td className="px-4 text-right font-mono tabular-nums text-slate-700">
                      {sc.matchedItems.toLocaleString()}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums text-slate-700">
                      {sc.returnedItems}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums text-slate-600">
                      {sc.durationNanos.toLocaleString()}
                    </td>
                    <td className="px-6 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {sc.durationMs.toFixed(3)} ms
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
