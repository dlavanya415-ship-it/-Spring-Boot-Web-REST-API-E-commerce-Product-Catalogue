import { useState } from 'react';
import {
  Activity,
  Database,
  FileText,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { CatalogueExplorer } from './components/CatalogueExplorer';
import { ValidationAndCorsLab } from './components/ValidationAndCorsLab';
import { ScaleBenchmarksView } from './components/ScaleBenchmarksView';
import { ArchitectureReportView } from './components/ArchitectureReportView';

type TabKey = 'explorer' | 'validation' | 'benchmarks' | 'report';

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: typeof Database }> = [
  { key: 'explorer', label: 'Catalogue Explorer', icon: Database },
  { key: 'validation', label: 'Validation & CORS', icon: ShieldCheck },
  { key: 'benchmarks', label: 'Scale Benchmarks', icon: Activity },
  { key: 'report', label: 'Architecture & Report', icon: FileText },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('explorer');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const activeLabel = NAV_ITEMS.find((item) => item.key === activeTab)?.label ?? 'Catalogue Explorer';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 shrink-0 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Product Catalogue API
          </span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto p-5 border-t border-slate-200 text-xs text-slate-500 space-y-1.5">
          <p className="font-medium text-slate-700">Java 21 · Spring Boot 3.4</p>
          <p>10,000-record scale · Explicit CORS · Non-root Docker &amp; CI</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="text-sm text-slate-500 truncate">
            <span>Product Catalogue API</span>
            <span className="mx-2 text-slate-300">/</span>
            <span className="font-semibold text-slate-900">{activeLabel}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('benchmarks')}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run 10k Benchmark
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('validation')}
              className="px-4 py-2 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Product
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'explorer' && (
            <CatalogueExplorer
              refreshTrigger={refreshTrigger}
              onSelectCreate={() => setActiveTab('validation')}
            />
          )}
          {activeTab === 'validation' && (
            <ValidationAndCorsLab
              onProductCreated={() => setRefreshTrigger((n) => n + 1)}
            />
          )}
          {activeTab === 'benchmarks' && <ScaleBenchmarksView />}
          {activeTab === 'report' && <ArchitectureReportView />}
        </main>
      </div>
    </div>
  );
}
