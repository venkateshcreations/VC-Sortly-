import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
  Layers,
  Play,
  RefreshCw,
  ServerOff,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { CardSorter } from './components/CardSorter';
import { ExportCenter } from './components/ExportCenter';
import { HelpPage } from './components/HelpPage';
import { LandingPage } from './components/LandingPage';
import { MyStudiesPage } from './components/MyStudiesPage';
import { Navbar } from './components/Navbar';
import { StudyCreator } from './components/StudyCreator';
import { StudySharePanel } from './components/StudySharePanel';
import { SAMPLE_STUDY } from './data/sampleStudy';
import type {
  MainNavTab,
  ParticipantResponse,
  Study,
  StudySubTab,
} from './types/study';
import {
  checkBackendHealth,
  fetchSharedStudy,
  publishStudyToBackend,
  submitResponseToBackend,
} from './utils/api';
import { exportStudyJSON } from './utils/exporters';
import {
  deleteStudy as deleteStoredStudy,
  duplicateStudy as duplicateStoredStudy,
  generateId,
  loadStudies,
  loadTheme,
  parseImportedStudyJson,
  saveTheme,
  type ThemeMode,
  upsertStudy,
} from './utils/storage';

function createBlankStudy(): Study {
  const now = new Date().toISOString();
  return {
    id: generateId('study'),
    title: 'Untitled Card Sort Study',
    description: '',
    instructions:
      'Group the cards into categories that make the most sense to you. Feel free to leave items ungrouped if they do not fit anywhere.',
    method: 'open',
    origin: 'local',
    createdAt: now,
    updatedAt: now,
    allowCardRename: false,
    allowCategoryRename: true,
    cards: [],
    categories: [],
    responses: [],
  };
}

function decodePortableStudyFromHash(hash: string): Study | null {
  if (!hash.startsWith('#import=')) return null;
  const encoded = hash.slice('#import='.length).trim();
  if (!encoded) return null;

  try {
    const binary = atob(decodeURIComponent(encoded));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const jsonText = new TextDecoder().decode(bytes);
    const rawParsed = JSON.parse(jsonText) as Record<string, unknown>;
    const normalizedPayload = {
      ...rawParsed,
      id: typeof rawParsed.id === 'string' && rawParsed.id ? rawParsed.id : generateId('study'),
      origin: 'local',
      responses: Array.isArray(rawParsed.responses) ? rawParsed.responses : [],
    };
    const result = parseImportedStudyJson(JSON.stringify(normalizedPayload));
    return result.ok ? result.study : null;
  } catch {
    return null;
  }
}

const STUDY_SUB_TABS: { id: StudySubTab; label: string; icon: typeof FileText }[] = [
  { id: 'setup', label: 'Study Setup', icon: FileText },
  { id: 'cards', label: 'Cards', icon: Layers },
  { id: 'preview', label: 'Preview', icon: Eye },
  { id: 'participate', label: 'Participate', icon: Play },
  { id: 'results', label: 'Results', icon: BarChart3 },
  { id: 'export', label: 'Export', icon: Download },
];

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [studies, setStudies] = useState<Study[]>(() => loadStudies());
  const [activeNavTab, setActiveNavTab] = useState<MainNavTab>('home');
  const [activeStudy, setActiveStudy] = useState<Study | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<StudySubTab>('setup');

  // Backend & sharing state
  const [backendAvailable, setBackendAvailable] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [isSyncingResults, setIsSyncingResults] = useState<boolean>(false);
  const [sharePanelOpen, setSharePanelOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Focused ?share=<shareId> participant mode
  const [sharedShareId, setSharedShareId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('share');
  });
  const [sharedStudy, setSharedStudy] = useState<Study | null>(null);
  const [sharedLoading, setSharedLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(new URLSearchParams(window.location.search).get('share'));
  });
  const [sharedError, setSharedError] = useState<'offline' | 'not-found' | null>(null);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  // Apply light/dark theme class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Check backend health & handle initial ?share= or #import= URLs
  useEffect(() => {
    let cancelled = false;

    async function initApp() {
      const healthy = await checkBackendHealth();
      if (!cancelled) {
        setBackendAvailable(healthy);
      }

      if (sharedShareId) {
        setSharedLoading(true);
        setSharedError(null);
        const fetched = await fetchSharedStudy(sharedShareId);
        if (!cancelled) {
          if (fetched) {
            setSharedStudy(fetched);
          } else {
            setSharedError(healthy ? 'not-found' : 'offline');
          }
          setSharedLoading(false);
        }
        return;
      }

      if (typeof window !== 'undefined' && window.location.hash.startsWith('#import=')) {
        const imported = decodePortableStudyFromHash(window.location.hash);
        // Clear hash cleanly regardless of outcome
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search
        );
        if (imported && !cancelled) {
          const nextStudies = upsertStudy(imported);
          setStudies(nextStudies);
          setActiveStudy(imported);
          setActiveNavTab('studies');
          setActiveSubTab('participate');
          showToast(`Imported "${imported.title}" to your local studies.`);
        } else if (!cancelled) {
          showToast('Could not decode portable study link. Try importing a .json package instead.');
        }
      }
    }

    void initApp();
    return () => {
      cancelled = true;
    };
  }, [sharedShareId, showToast]);

  // Auto-sync shared study responses when viewing Results tab
  const syncSharedStudy = useCallback(async (shareId: string) => {
    const healthy = await checkBackendHealth();
    setBackendAvailable(healthy);
    if (!healthy) return;

    setIsSyncingResults(true);
    try {
      const latest = await fetchSharedStudy(shareId);
      if (latest) {
        setActiveStudy(latest);
        setStudies(upsertStudy(latest));
      }
    } finally {
      setIsSyncingResults(false);
    }
  }, []);

  useEffect(() => {
    if (
      activeSubTab !== 'results' ||
      activeStudy?.origin !== 'shared' ||
      !activeStudy.shareId
    ) {
      return;
    }

    let cancelled = false;
    const shareId = activeStudy.shareId;

    async function runSync() {
      const healthy = await checkBackendHealth();
      if (cancelled) return;
      setBackendAvailable(healthy);
      if (!healthy) return;

      const latest = await fetchSharedStudy(shareId);
      if (!cancelled && latest) {
        setActiveStudy(latest);
        setStudies(upsertStudy(latest));
      }
    }

    void runSync();
    return () => {
      cancelled = true;
    };
  }, [activeSubTab, activeStudy?.origin, activeStudy?.shareId]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleStartNewStudy = () => {
    const newStudy = createBlankStudy();
    const next = upsertStudy(newStudy);
    setStudies(next);
    setActiveStudy(newStudy);
    setActiveNavTab('create');
    setActiveSubTab('setup');
    setSharePanelOpen(false);
  };

  const handleTrySampleStudy = () => {
    const demoCopy: Study = {
      ...SAMPLE_STUDY,
      origin: 'demo',
      cards: SAMPLE_STUDY.cards.map((c) => ({ ...c })),
      categories: SAMPLE_STUDY.categories.map((cat) => ({ ...cat })),
      responses: SAMPLE_STUDY.responses.map((r) => ({ ...r })),
    };
    setActiveStudy(demoCopy);
    setActiveNavTab('sample');
    setActiveSubTab('results');
    setSharePanelOpen(false);
  };

  const handleNavigate = (tab: MainNavTab) => {
    if (tab === 'create') {
      handleStartNewStudy();
      return;
    }
    if (tab === 'sample') {
      handleTrySampleStudy();
      return;
    }
    setActiveStudy(null);
    setActiveNavTab(tab);
  };

  const handleOpenStudy = (study: Study, initialTab: StudySubTab = 'setup') => {
    setActiveStudy(study);
    setActiveNavTab('studies');
    setActiveSubTab(initialTab);
    setSharePanelOpen(false);
  };

  const handleUpdateActiveStudy = (updated: Study) => {
    const stamped: Study = {
      ...updated,
      updatedAt: new Date().toISOString(),
    };
    setActiveStudy(stamped);
    if (stamped.origin !== 'demo') {
      setStudies(upsertStudy(stamped));
    }
  };

  const handleSubmitLocalOrDemoResponse = async (response: ParticipantResponse) => {
    if (!activeStudy) return;

    const updatedLocal: Study = {
      ...activeStudy,
      updatedAt: new Date().toISOString(),
      responses: [...activeStudy.responses, response],
    };

    setActiveStudy(updatedLocal);

    if (activeStudy.origin === 'demo') {
      showToast('Demo response recorded in this session.');
      return;
    }

    setStudies(upsertStudy(updatedLocal));

    if (activeStudy.origin === 'shared' && activeStudy.shareId && backendAvailable) {
      const synced = await submitResponseToBackend(activeStudy.shareId, response);
      if (synced) {
        setActiveStudy(synced);
        setStudies(upsertStudy(synced));
        showToast('Response saved locally and synced to shared backend.');
        return;
      }
    }

    showToast('Response saved to local study storage.');
  };

  const handlePublishToBackend = async () => {
    if (!activeStudy) return;
    setIsPublishing(true);
    try {
      const healthy = await checkBackendHealth();
      setBackendAvailable(healthy);
      if (!healthy) {
        throw new Error(
          'Backend server is offline. Start it with "npm run server" or "npm run dev:full" to publish shared links.'
        );
      }

      const published = await publishStudyToBackend(activeStudy);
      setActiveStudy(published);
      if (published.origin !== 'demo') {
        setStudies(upsertStudy(published));
      }
      showToast('Study published! Share link is ready.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopyShareLink = (url: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url);
    }
    showToast('Share link copied to clipboard.');
  };

  const handleDuplicateStudy = (study: Study) => {
    const copy = duplicateStoredStudy(study);
    setStudies(loadStudies());
    showToast(`Duplicated "${study.title}".`);
    return copy;
  };

  const handleDeleteStudy = (studyId: string) => {
    const next = deleteStoredStudy(studyId);
    setStudies(next);
    if (activeStudy?.id === studyId) {
      setActiveStudy(null);
    }
    showToast('Study deleted.');
  };

  const handleImportStudy = (study: Study) => {
    const next = upsertStudy(study);
    setStudies(next);
    setActiveStudy(study);
    setActiveNavTab('studies');
    setActiveSubTab('setup');
    showToast(`Imported "${study.title}".`);
  };

  const handleExitSharedParticipantView = () => {
    setSharedShareId(null);
    setSharedStudy(null);
    setSharedError(null);
    setSubmitNotice(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('share');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    setActiveNavTab('home');
  };

  const handleSubmitSharedParticipantResponse = async (response: ParticipantResponse) => {
    if (!sharedShareId || !sharedStudy) return;
    setSubmitNotice(null);
    const updated = await submitResponseToBackend(sharedShareId, response);
    if (updated) {
      setSharedStudy(updated);
      showToast('Thank you! Your anonymous response has been submitted.');
    } else {
      setSubmitNotice(
        'Could not reach the study backend to save your response centrally. Make sure the backend server is running, or export/share your results manually.'
      );
    }
  };

  // Render focused Participant View when ?share=<shareId> is present
  if (sharedShareId) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleExitSharedParticipantView}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to VC-Sortly Home
              </button>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <ShieldCheck className="w-3.5 h-3.5" />
              Anonymous Participant Session
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          {sharedLoading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
              <RefreshCw className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Loading shared study...
              </p>
            </div>
          ) : sharedStudy ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/70 dark:bg-indigo-950/30 px-4 py-3 text-xs sm:text-sm text-indigo-900 dark:text-indigo-200 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>
                  You are participating in an anonymous card sorting study. No personal data or
                  account is required—your grouping is sent directly to the study&apos;s shared
                  endpoint.
                </span>
              </div>

              {submitNotice && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{submitNotice}</span>
                </div>
              )}

              <CardSorter
                study={sharedStudy}
                isPreview={false}
                onSubmitResponse={handleSubmitSharedParticipantResponse}
              />
            </div>
          ) : (
            <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-4">
              <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <ServerOff className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                {sharedError === 'offline'
                  ? 'Study Backend Unreachable'
                  : 'Shared Study Not Found'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {sharedError === 'offline'
                  ? 'This shared link requires the VC-Sortly Express backend to fetch the study and collect responses centrally, but the backend server is currently offline.'
                  : `No shared study was found for ID "${sharedShareId}". The link may be invalid or the server data was reset.`}
              </p>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  How to run or import locally:
                </p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    Start the local backend + frontend together with{' '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700">
                      npm run dev:full
                    </code>{' '}
                    (or <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700">npm run server</code>).
                  </li>
                  <li>
                    Or ask the study creator for a downloadable{' '}
                    <strong>.json study package</strong> and import it in{' '}
                    <strong>My Studies</strong>.
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleExitSharedParticipantView}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to VC-Sortly Home
                </button>
              </div>
            </div>
          )}
        </main>

        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium shadow-lg">
            {toastMessage}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar
        activeTab={activeNavTab}
        onNavigate={handleNavigate}
        studiesCount={studies.length}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeStudy ? (
          <div className="space-y-6">
            {/* Study Workspace Header */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStudy(null);
                        setActiveNavTab('studies');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      My Studies
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">/</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                        activeStudy.origin === 'demo'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                          : activeStudy.origin === 'shared'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {activeStudy.origin === 'demo' && <Sparkles className="w-3 h-3" />}
                      {activeStudy.origin === 'demo'
                        ? 'Sample / Demo Mode'
                        : activeStudy.origin === 'shared'
                          ? 'Shared Study'
                          : 'Local Study'}
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                    {activeStudy.title || 'Untitled Card Sort Study'}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {activeStudy.cards.length} cards
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {activeStudy.responses.length} responses
                  </span>
                  {activeStudy.origin === 'shared' && activeStudy.shareId && (
                    <button
                      type="button"
                      onClick={() => activeStudy.shareId && void syncSharedStudy(activeStudy.shareId)}
                      disabled={isSyncingResults}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isSyncingResults ? 'animate-spin' : ''}`}
                      />
                      Sync Responses
                    </button>
                  )}
                </div>
              </div>

              {/* Sub-navigation tabs */}
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto pb-1">
                {STUDY_SUB_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveSubTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Demo Mode Notice */}
            {activeStudy.origin === 'demo' && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                <span>
                  <strong>Sample Study Mode:</strong> Changes and test responses here stay in this
                  browser session and won&apos;t overwrite your saved studies.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const savedCopy = duplicateStoredStudy(activeStudy);
                    setStudies(loadStudies());
                    setActiveStudy(savedCopy);
                    setActiveNavTab('studies');
                    showToast('Saved a local copy of the sample study.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs self-start sm:self-auto shrink-0 transition-colors"
                >
                  Save Copy to My Studies
                </button>
              </div>
            )}

            {/* Active Study Sub-tab Content */}
            {(activeSubTab === 'setup' || activeSubTab === 'cards') && (
              <StudyCreator
                study={activeStudy}
                onChange={handleUpdateActiveStudy}
                onPreview={() => setActiveSubTab('preview')}
                onGoToParticipate={() => setActiveSubTab('participate')}
                activeSubTab={activeSubTab}
                onSubTabChange={setActiveSubTab}
              />
            )}

            {activeSubTab === 'preview' && (
              <CardSorter
                study={activeStudy}
                isPreview={true}
                onSubmitResponse={handleSubmitLocalOrDemoResponse}
                onExitPreview={() => setActiveSubTab('cards')}
                onViewResults={() => setActiveSubTab('results')}
              />
            )}

            {activeSubTab === 'participate' && (
              <div className="space-y-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                  <button
                    type="button"
                    onClick={() => setSharePanelOpen((prev) => !prev)}
                    className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <Share2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        Share Study &amp; Collect Participant Responses
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          backendAvailable
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {backendAvailable ? 'Backend Online' : 'Local-Only Mode'}
                      </span>
                    </div>
                    {sharePanelOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>
                  {sharePanelOpen && (
                    <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800">
                      <StudySharePanel
                        study={activeStudy}
                        backendAvailable={backendAvailable}
                        isPublishing={isPublishing}
                        onPublishToBackend={handlePublishToBackend}
                        onDownloadPackage={() => exportStudyJSON(activeStudy)}
                        onCopyShareLink={handleCopyShareLink}
                      />
                    </div>
                  )}
                </div>

                <CardSorter
                  study={activeStudy}
                  isPreview={false}
                  onSubmitResponse={handleSubmitLocalOrDemoResponse}
                  onViewResults={() => setActiveSubTab('results')}
                />
              </div>
            )}

            {activeSubTab === 'results' && <AnalyticsDashboard study={activeStudy} />}

            {activeSubTab === 'export' && <ExportCenter study={activeStudy} />}
          </div>
        ) : (
          <>
            {activeNavTab === 'home' && (
              <LandingPage
                onStartNewStudy={handleStartNewStudy}
                onTrySampleStudy={handleTrySampleStudy}
              />
            )}

            {activeNavTab === 'studies' && (
              <MyStudiesPage
                studies={studies}
                onOpenStudy={handleOpenStudy}
                onCreateStudy={handleStartNewStudy}
                onTrySampleStudy={handleTrySampleStudy}
                onCloneSampleStudy={() => {
                  const cloned = duplicateStoredStudy(SAMPLE_STUDY);
                  setStudies(loadStudies());
                  setActiveStudy(cloned);
                  setActiveSubTab('setup');
                  showToast('Cloned Sample Study into My Studies for practice.');
                }}
                onDuplicateStudy={handleDuplicateStudy}
                onDeleteStudy={handleDeleteStudy}
                onImportStudy={handleImportStudy}
              />
            )}

            {activeNavTab === 'help' && <HelpPage />}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              VC-Sortly – UX Card Sorting Tool
            </span>
            <span aria-hidden="true">·</span>
            <span>100% Free · No Login · Privacy-First</span>
            <span aria-hidden="true">·</span>
            <a
              href="https://github.com/venkateshcreations/VC-Sortly-"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 underline-offset-2 hover:underline"
            >
              GitHub Repository
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-1.5 text-center sm:text-right">
            <span>Created by</span>
            <a
              href="https://venkateshcreations.github.io/portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 underline-offset-2 hover:underline"
            >
              Venkatesh Ammireddy
            </a>
            <span className="text-slate-400 dark:text-slate-500">
              (Creative UX Director · AI-Native UX Architect · Design Director)
            </span>
          </div>
        </div>
      </footer>

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
