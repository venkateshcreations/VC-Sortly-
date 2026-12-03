import { useState } from 'react';
import {
  ChevronDown,
  FolderOpen,
  GitBranch,
  Grid3X3,
  HelpCircle,
  Keyboard,
  Lock,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';

const METHOD_COMPARISON = [
  {
    name: 'Open Card Sorting',
    icon: FolderOpen,
    whenToUse: 'Early discovery, new products, or redesigning messy navigation from scratch.',
    howItWorks:
      'Participants group cards into clusters that make sense to them and name each group in their own words.',
    output: 'Reveals natural mental models and the exact vocabulary users expect.',
  },
  {
    name: 'Closed Card Sorting',
    icon: Lock,
    whenToUse: 'Validating an existing navigation bar, sitemap, or fixed set of categories.',
    howItWorks:
      'Participants place cards into predefined categories only—they cannot create new groups.',
    output: 'Measures placement agreement and highlights ambiguous labels that split across categories.',
  },
  {
    name: 'Hybrid Card Sorting',
    icon: SlidersHorizontal,
    whenToUse: 'Evolving an existing IA where core sections exist but new concepts may need a home.',
    howItWorks:
      'Participants start with predefined categories and can also create custom groups for items that do not fit.',
    output: 'Balances structural validation with discovery of missing categories.',
  },
];

const KEYBOARD_SHORTCUTS = [
  { keys: ['Tab', 'Shift + Tab'], action: 'Move focus between unsorted cards, category columns, and action buttons.' },
  { keys: ['Enter', 'Space'], action: 'Select a focused card or activate the focused category drop action.' },
  { keys: ['Arrow Keys'], action: 'Navigate between cards in a list or move across category options when assigning.' },
  { keys: ['Escape'], action: 'Cancel an active card selection or close an open dialog/modal.' },
];

interface FaqItem {
  id: string;
  category: 'Methodology' | 'Privacy & Sharing' | 'Analytics & Exports';
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-method',
    category: 'Methodology',
    question: 'When should I choose Open, Closed, or Hybrid card sorting?',
    answer:
      'Use Open card sorting when designing navigation from scratch and you want to discover how users naturally name groups. Use Closed card sorting when you already have fixed category names and want to test if users find items in the right places. Use Hybrid when you have starter categories but want to allow new ideas if a category feels missing.',
  },
  {
    id: 'faq-sample-size',
    category: 'Methodology',
    question: 'How many cards and participants are recommended for reliable results?',
    answer:
      'For most studies, 15 to 30 cards keeps sessions focused (under 10 minutes) without fatiguing participants. For qualitative patterns and similarity matrices, 10 to 20 completed participants typically reveal clear clusters and consensus.',
  },
  {
    id: 'faq-no-login',
    category: 'Privacy & Sharing',
    question: 'Do participants need an account or login to complete my study?',
    answer:
      'No. VC-Sortly is 100% free with zero login, zero signup, and zero personal data collection. Participants can open a shared link or sort locally on your device immediately.',
  },
  {
    id: 'faq-storage',
    category: 'Privacy & Sharing',
    question: 'Where are my studies stored, and how do I avoid losing them?',
    answer:
      'Local studies and in-progress sorting drafts are autosaved in your browser’s localStorage. Because clearing browser site data removes localStorage, we recommend exporting a .json study package or downloading your XLSX/PDF results for long-term backup.',
  },
  {
    id: 'faq-sharing',
    category: 'Privacy & Sharing',
    question: 'How does sharing across devices work without user accounts?',
    answer:
      'When the lightweight VC-Sortly sharing backend is running, publishing a study generates an anonymous ?share= link that collects responses from other browsers or devices. In serverless/local-only mode, you can still share a portable #import= link or .json study package—and VC-Sortly clearly tells you which mode is active.',
  },
  {
    id: 'faq-unsorted',
    category: 'Methodology',
    question: 'What happens if a participant leaves some cards unsorted?',
    answer:
      'In Open and Hybrid studies, participants can leave cards ungrouped if they do not fit anywhere. In Analytics → Category Analysis, VC-Sortly highlights cards with high uncategorized rates under "Cards Participants Struggled to Categorize" so you can spot confusing labels.',
  },
  {
    id: 'faq-matrix-dendrogram',
    category: 'Analytics & Exports',
    question: 'How do I read the Similarity Matrix and Dendrogram?',
    answer:
      'The Similarity Matrix shows the percentage of completed participants who placed any two cards in the same group (darker cells = stronger agreement). The Dendrogram uses hierarchical clustering (UPGMA) to show how cards merge as you lower the similarity threshold slider—helping you pick clean top-level navigation buckets.',
  },
  {
    id: 'faq-exports',
    category: 'Analytics & Exports',
    question: 'Which export format should I download?',
    answer:
      'Download the PDF Research Report for stakeholder presentations (includes methodology, tables, key findings, recommendations, and chart snapshots). Use Excel (XLSX) or CSV for custom spreadsheet analysis, JSON for full study backups, and PNG for dropping individual charts into slides.',
  },
  {
    id: 'faq-practice',
    category: 'Methodology',
    question: 'How can I practice using VC-Sortly before running a real study?',
    answer:
      'Click "Try Sample Study" to explore the E-commerce Website Navigation demo with 12 realistic responses, or click "Load Practice Template" inside Study Creator → Cards to populate starter cards with 0 fake participant counts.',
  },
];

export function HelpPage() {
  const [openIds, setOpenIds] = useState<string[]>(['faq-method']);

  const toggleFaq = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const allExpanded = openIds.length === FAQ_ITEMS.length;

  const toggleAllFaqs = () => {
    setOpenIds(allExpanded ? [] : FAQ_ITEMS.map((item) => item.id));
  };
  return (
    <div className="mx-auto max-w-5xl space-y-10 pb-16">
      {/* Page Header */}
      <header className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-600/15 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/20">
          Documentation &amp; Guide
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          How VC-Sortly Works
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
          Learn when to use Open, Closed, or Hybrid card sorting, how to read Similarity Matrices
          and Dendrograms, and how VC-Sortly keeps your research fast and privacy-first.
        </p>
      </header>

      {/* Open vs Closed vs Hybrid */}
      <section aria-labelledby="help-methods-heading" className="space-y-4">
        <h2
          id="help-methods-heading"
          className="text-xl font-bold text-slate-900 dark:text-white"
        >
          1. Open vs. Closed vs. Hybrid Card Sorting
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {METHOD_COMPARISON.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.name}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {item.name}
                </h3>
                <dl className="mt-3 space-y-2.5 text-sm">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Best for
                    </dt>
                    <dd className="mt-0.5 text-slate-700 dark:text-slate-300">{item.whenToUse}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      How it works
                    </dt>
                    <dd className="mt-0.5 text-slate-700 dark:text-slate-300">{item.howItWorks}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      What you learn
                    </dt>
                    <dd className="mt-0.5 text-slate-700 dark:text-slate-300">{item.output}</dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interpreting Matrix & Dendrogram */}
      <section aria-labelledby="help-analytics-heading" className="space-y-4">
        <h2
          id="help-analytics-heading"
          className="text-xl font-bold text-slate-900 dark:text-white"
        >
          2. Interpreting Similarity Matrices &amp; Dendrograms
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                <Grid3X3 className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Similarity Matrix
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Each cell shows the percentage of completed participants who placed a pair of cards
              into the <strong>same category</strong>—regardless of what they named that category.
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              <li>
                <strong className="text-slate-900 dark:text-white">75%–100%:</strong> Strong mental
                model consensus; these items almost always belong together.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">40%–74%:</strong> Moderate
                association; worth checking whether labels overlap or need clearer wording.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">0%–39%:</strong> Weak or rare
                pairing; items likely belong in separate sections.
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <GitBranch className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Hierarchical Dendrogram
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              A dendrogram turns pairwise similarity scores into a tree of nested clusters. Cards
              that join together at a higher agreement percentage form tighter, more cohesive
              groups.
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              <li>
                <strong className="text-slate-900 dark:text-white">Short/high branches:</strong>{' '}
                Tightly coupled items ideal for a single sub-menu or page section.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">Long/low merges:</strong>{' '}
                Broader top-level navigation buckets or distinct user journeys.
              </li>
              <li>
                <strong className="text-slate-900 dark:text-white">Outlier leaves:</strong> Cards
                that merge very late often represent standalone utility links (e.g., Search or Home).
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Keyboard Accessibility */}
      <section
        aria-labelledby="help-keyboard-heading"
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
            <Keyboard className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2
            id="help-keyboard-heading"
            className="text-xl font-bold text-slate-900 dark:text-white"
          >
            3. Keyboard Accessibility Shortcuts
          </h2>
        </div>
        <p className="mb-5 text-sm text-slate-600 dark:text-slate-300">
          Participants can complete an entire card sort without a mouse using keyboard navigation
          and quick-assign controls.
        </p>

        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
          {KEYBOARD_SHORTCUTS.map((shortcut) => (
            <div
              key={shortcut.action}
              className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {shortcut.keys.map((keyLabel) => (
                  <kbd
                    key={keyLabel}
                    className="rounded-md border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {keyLabel}
                  </kbd>
                ))}
              </div>
              <span className="text-sm text-slate-600 dark:text-slate-300">{shortcut.action}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy & Local-First + Backend Sharing */}
      <section aria-labelledby="help-privacy-heading" className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="help-privacy-heading"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Privacy &amp; Local-First Storage
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            VC-Sortly requires <strong>no login, no signup, and no personal data</strong>. Studies
            you create and sorting drafts in progress are saved directly in your browser&apos;s{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
              localStorage
            </code>
            . You can export any study as a portable{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
              .json
            </code>{' '}
            file for backup or offline sharing.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Sharing &amp; Remote Responses
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            When you publish a shareable study link, VC-Sortly stores only the study configuration
            and anonymous participant sort responses on the study backend—never names, emails, or
            account profiles. Studies clearly display whether they are <strong>Local</strong>,{' '}
            <strong>Shared</strong>, or <strong>Demo</strong>.
          </p>
        </div>
      </section>

      {/* Frequently Asked Questions Accordion */}
      <section
        aria-labelledby="help-faq-heading"
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="help-faq-heading"
                className="text-xl font-bold text-slate-900 dark:text-white"
              >
                4. Frequently Asked Questions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Quick answers on card sorting methodology, privacy, sharing, and exports.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleAllFaqs}
            className="self-start rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 sm:self-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {allExpanded ? 'Collapse All' : 'Expand All'}
          </button>
        </div>

        <div className="divide-y divide-slate-200/80 rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openIds.includes(item.id);
            return (
              <div key={item.id} className="bg-white first:rounded-t-xl last:rounded-b-xl dark:bg-slate-900">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${item.id}-panel`}
                  onClick={() => toggleFaq(item.id)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-slate-50/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-slate-800/50"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2.5">
                    <span className="inline-flex w-fit rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {item.category}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div
                    id={`${item.id}-panel`}
                    className="border-t border-slate-100 bg-slate-50/50 px-4 py-3.5 text-sm leading-relaxed text-slate-600 dark:border-slate-800/80 dark:bg-slate-950/40 dark:text-slate-300"
                  >
                    {item.answer}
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
