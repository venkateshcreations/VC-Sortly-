import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FolderOpen,
  Layers,
  Lock,
  MousePointerClick,
  PlusCircle,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { LandingShowcase } from './LandingShowcase';

interface LandingPageProps {
  onStartNewStudy: () => void;
  onTrySampleStudy: () => void;
}

const SORTING_METHODS = [
  {
    title: 'Open Card Sorting',
    badge: 'Discovery',
    description:
      'Participants group cards however they want and create their own category labels. Ideal for uncovering mental models from scratch.',
    icon: FolderOpen,
    accentClass:
      'bg-indigo-50 text-indigo-600 ring-indigo-600/15 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/20',
  },
  {
    title: 'Closed Card Sorting',
    badge: 'Validation',
    description:
      'Participants sort cards into a fixed set of predefined categories. Best for testing an existing navigation or taxonomy structure.',
    icon: Lock,
    accentClass:
      'bg-blue-50 text-blue-600 ring-blue-600/15 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/20',
  },
  {
    title: 'Hybrid Card Sorting',
    badge: 'Flexible',
    description:
      'Start with predefined categories while still letting participants create new groups when existing ones do not fit.',
    icon: SlidersHorizontal,
    accentClass:
      'bg-emerald-50 text-emerald-600 ring-emerald-600/15 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/20',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Create cards & choose method',
    description:
      'Define your study title, instructions, and cards. Pick Open, Closed, or Hybrid sorting and optionally add starter categories.',
    icon: PlusCircle,
  },
  {
    step: '02',
    title: 'Participants sort cards',
    description:
      'Run sessions locally or share a study link. Participants drag, drop, or keyboard-assign cards into groups at their own pace.',
    icon: MousePointerClick,
  },
  {
    step: '03',
    title: 'Analyze similarity & cluster patterns',
    description:
      'Explore category agreement, pairwise similarity matrices, and hierarchical dendrograms to design intuitive navigation.',
    icon: BarChart3,
  },
];

export function LandingPage({ onStartNewStudy, onTrySampleStudy }: LandingPageProps) {
  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white px-6 py-12 shadow-sm sm:px-10 sm:py-16 lg:px-14 dark:border-slate-800 dark:bg-slate-900">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-0 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl dark:bg-blue-500/10"
        />

        <div className="relative mx-auto max-w-3xl text-center">
          {/* Logo & Tagline */}
          <div className="mb-5 inline-flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 dark:border-slate-700/80 dark:bg-slate-800/70">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white dark:bg-indigo-500">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-white">VC-Sortly</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Organize ideas. Understand users. Build better experiences.
            </span>
          </div>

          {/* Privacy-First Badge */}
          <div className="mb-6 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              100% Free · No Login · No Signup · Privacy-First
            </span>
          </div>

          {/* Headline */}
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            Make better information architecture decisions.
          </h1>

          {/* Short Description */}
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            Card sorting helps UX teams discover how people naturally organize content, menus, and
            features. Launch a study in seconds, collect participant groupings, and turn raw sorts
            into clear similarity and cluster insights.
          </p>

          {/* CTAs */}
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <button
              type="button"
              onClick={onStartNewStudy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:w-auto dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus-visible:ring-offset-slate-900"
            >
              <span>Start New Study</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onTrySampleStudy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 shadow-xs transition-all hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/40 dark:hover:bg-slate-700"
            >
              <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span>Try Sample Study</span>
            </button>
          </div>

          {/* Trust micro-row */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              Zero accounts or tracking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              Keyboard &amp; drag-and-drop sorting
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              Instant Matrix &amp; Dendrogram analytics
            </span>
          </div>

          {/* Interactive 2D Auto-Slider Feature Showcase */}
          <LandingShowcase />
        </div>
      </section>

      {/* Three Feature Highlights */}
      <section aria-labelledby="methods-heading">
        <div className="mb-8 text-center">
          <h2
            id="methods-heading"
            className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white"
          >
            Choose the right card sorting method
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-400">
            Run exploratory discovery or validate an existing structure with one unified workspace.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {SORTING_METHODS.map((method) => {
            const Icon = method.icon;
            return (
              <div
                key={method.title}
                className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/30"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${method.accentClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {method.badge}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {method.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {method.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3-Step Visual Workflow */}
      <section
        aria-labelledby="how-it-works-heading"
        className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-10 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-8 text-center">
          <h2
            id="how-it-works-heading"
            className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white"
          >
            How card sorting works
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-400">
            From study setup to actionable UX insights in three simple steps.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative flex flex-col rounded-2xl border border-slate-200/70 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs dark:bg-indigo-500">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold tracking-widest text-indigo-600/80 dark:text-indigo-400">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.description}
                </p>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-4 top-1/2 hidden -translate-y-1/2 text-slate-300 md:block dark:text-slate-600"
                  >
                    <ArrowRight className="h-5 w-5" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
