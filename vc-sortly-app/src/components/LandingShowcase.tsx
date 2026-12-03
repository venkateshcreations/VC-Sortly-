import { useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Layers,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';

interface ShowcaseSlide {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  icon: typeof Layers;
}

const SLIDES: ShowcaseSlide[] = [
  {
    id: 'sorting',
    label: 'Card Sorting',
    title: 'Drag, drop, or keyboard-assign cards',
    subtitle: 'Supports Open, Closed & Hybrid methods with instant autosave and undo/redo.',
    icon: Layers,
  },
  {
    id: 'matrix',
    label: 'Similarity Matrix',
    title: 'Spot natural mental models at a glance',
    subtitle: 'See exactly how often participants grouped any two items together.',
    icon: BarChart3,
  },
  {
    id: 'dendrogram',
    label: 'Cluster Dendrogram',
    title: 'Explore hierarchical IA structures',
    subtitle: 'Adjust the similarity threshold slider to discover optimal navigation groups.',
    icon: GitBranch,
  },
  {
    id: 'exports',
    label: 'Research Exports',
    title: 'Download publication-ready reports',
    subtitle: 'Export PDF reports, Excel XLSX, CSV, JSON, and PNG charts with zero login.',
    icon: Download,
  },
];

export function LandingShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
      setTick((t) => t + 1);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const activeSlide = SLIDES[activeIndex];

  const handleSelectSlide = (idx: number) => {
    setActiveIndex(idx);
    setTick((t) => t + 1);
  };

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="mt-10 rounded-2xl border border-slate-200/90 bg-slate-50/90 p-4 text-left shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-950/75"
    >
      {/* Top Controls & Function Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Feature walkthrough">
          {SLIDES.map((slide, idx) => {
            const Icon = slide.icon;
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectSlide(idx)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500'
                    : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{slide.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume feature slider' : 'Pause feature slider'}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isPaused ? (
              <>
                <Play className="h-3 w-3" aria-hidden="true" />
                <span>Play</span>
              </>
            ) : (
              <>
                <Pause className="h-3 w-3" aria-hidden="true" />
                <span>Auto</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Slide Caption */}
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {activeSlide.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{activeSlide.subtitle}</p>
        </div>
        <div className="flex items-center gap-1.5 pt-1 sm:pt-0">
          {SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => handleSelectSlide(idx)}
              aria-label={`Go to ${slide.label}`}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === activeIndex
                  ? 'w-6 bg-indigo-600 dark:bg-indigo-400'
                  : 'w-2 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Animated Slide Stage */}
      <div key={`${activeSlide.id}-${tick}`} className="animate-[fadeSlide_0.35s_ease-out]">
        {activeSlide.id === 'sorting' && (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>UNSORTED DECK</span>
                <span>2 left</span>
              </div>
              <div className="space-y-1.5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Wishlist
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Reviews
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-indigo-300/80 bg-white p-3 shadow-xs dark:border-indigo-500/40 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                <span>Shopping &amp; Checkout</span>
                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] dark:bg-indigo-500/15">
                  3 cards
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Shopping Cart
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Checkout
                </div>
                <div className="animate-pulse rounded-lg border border-indigo-400 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:border-indigo-500 dark:bg-indigo-500/20 dark:text-indigo-200">
                  + Payment Methods (Dropped)
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Account &amp; Profile</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">
                  3 cards
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  My Account
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Order History
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Login / Register
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSlide.id === 'matrix' && (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>PAIRWISE SIMILARITY HEATMAP</span>
                <span className="text-emerald-600 dark:text-emerald-400">12 Participants</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-semibold">
                <div className="py-1.5 text-left text-slate-500 dark:text-slate-400">Card</div>
                <div className="py-1.5 text-slate-500 dark:text-slate-400">Cart</div>
                <div className="py-1.5 text-slate-500 dark:text-slate-400">Checkout</div>
                <div className="py-1.5 text-slate-500 dark:text-slate-400">Returns</div>

                <div className="py-2 text-left text-slate-700 dark:text-slate-200">Cart</div>
                <div className="rounded bg-indigo-600 py-2 text-white">100%</div>
                <div className="animate-pulse rounded bg-indigo-500 py-2 text-white ring-2 ring-indigo-300 dark:ring-indigo-400/50">
                  91%
                </div>
                <div className="rounded bg-indigo-100 py-2 text-indigo-900 dark:bg-indigo-500/20 dark:text-indigo-200">
                  27%
                </div>

                <div className="py-2 text-left text-slate-700 dark:text-slate-200">Checkout</div>
                <div className="rounded bg-indigo-500 py-2 text-white">91%</div>
                <div className="rounded bg-indigo-600 py-2 text-white">100%</div>
                <div className="rounded bg-indigo-200 py-2 text-indigo-900 dark:bg-indigo-500/30 dark:text-indigo-200">
                  36%
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  High Affinity Pair
                </span>
                <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">
                  Shopping Cart + Checkout
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  91% of participants placed these together—strong signal for top-level checkout grouping.
                </p>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full w-[91%] rounded-full bg-indigo-600 dark:bg-indigo-400" />
              </div>
            </div>
          </div>
        )}

        {activeSlide.id === 'dendrogram' && (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>UPGMA HIERARCHICAL CLUSTERING</span>
                <span className="text-indigo-600 dark:text-indigo-400">Threshold: 65%</span>
              </div>
              <svg viewBox="0 0 360 110" className="h-28 w-full">
                {/* Cluster 1 */}
                <line x1="20" y1="22" x2="110" y2="22" stroke="currentColor" className="text-indigo-500" strokeWidth="2" />
                <line x1="20" y1="45" x2="110" y2="45" stroke="currentColor" className="text-indigo-500" strokeWidth="2" />
                <line x1="110" y1="22" x2="110" y2="45" stroke="currentColor" className="text-indigo-500" strokeWidth="2" />
                <line x1="110" y1="33" x2="220" y2="33" stroke="currentColor" className="text-indigo-400" strokeWidth="2" />

                {/* Cluster 2 */}
                <line x1="20" y1="72" x2="150" y2="72" stroke="currentColor" className="text-emerald-500" strokeWidth="2" />
                <line x1="20" y1="95" x2="150" y2="95" stroke="currentColor" className="text-emerald-500" strokeWidth="2" />
                <line x1="150" y1="72" x2="150" y2="95" stroke="currentColor" className="text-emerald-500" strokeWidth="2" />
                <line x1="150" y1="83" x2="220" y2="83" stroke="currentColor" className="text-emerald-400" strokeWidth="2" />

                {/* Root */}
                <line x1="220" y1="33" x2="220" y2="83" stroke="currentColor" className="text-slate-400" strokeWidth="2" />
                <line x1="185" y1="8" x2="185" y2="104" stroke="#6366f1" strokeDasharray="4 4" strokeWidth="1.5" />

                <text x="24" y="18" className="fill-slate-700 text-[9px] font-medium dark:fill-slate-300">Shopping Cart</text>
                <text x="24" y="41" className="fill-slate-700 text-[9px] font-medium dark:fill-slate-300">Checkout</text>
                <text x="24" y="68" className="fill-slate-700 text-[9px] font-medium dark:fill-slate-300">Returns</text>
                <text x="24" y="91" className="fill-slate-700 text-[9px] font-medium dark:fill-slate-300">Customer Support</text>
                <text x="192" y="16" className="fill-indigo-600 text-[9px] font-semibold dark:fill-indigo-400">65% Cut</text>
              </svg>
            </div>

            <div className="flex flex-col justify-center space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-2 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                <p className="text-[11px] font-semibold text-indigo-800 dark:text-indigo-200">
                  Cluster A (88% cohesion)
                </p>
                <p className="text-[11px] text-indigo-600 dark:text-indigo-300">
                  Cart, Checkout, Payment
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                  Cluster B (76% cohesion)
                </p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-300">
                  Returns, Support, Shipping
                </p>
              </div>
            </div>
          </div>
        )}

        {activeSlide.id === 'exports' && (
          <div className="grid gap-2.5 sm:grid-cols-4">
            {[
              {
                name: 'PDF Research Report',
                detail: 'Methodology, charts & findings',
                icon: FileText,
                badge: 'PDF',
              },
              {
                name: 'Excel Workbook',
                detail: '4 structured sheets (XLSX)',
                icon: FileSpreadsheet,
                badge: 'XLSX',
              },
              {
                name: 'Raw Data & Matrix',
                detail: 'Participant & pairwise CSV',
                icon: Download,
                badge: 'CSV / JSON',
              },
              {
                name: 'Chart Snapshots',
                detail: 'Matrix & Dendrogram images',
                icon: BarChart3,
                badge: 'PNG',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.name}
                  className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {item.badge}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs font-semibold text-slate-900 dark:text-white">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
