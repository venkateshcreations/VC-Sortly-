import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Grid3X3,
  Loader2,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { Study } from '../types/study';
import { computeStudyAnalytics } from '../utils/analytics';
import {
  exportParticipantCSV,
  exportParticipantJSON,
  exportStudyCSV,
  exportStudyJSON,
  exportStudyPDF,
  exportStudyXLSX,
  exportSimilarityMatrixCSV,
} from '../utils/exporters';

interface ExportCenterProps {
  study: Study;
}

type ExportKey =
  | 'csv'
  | 'xlsx'
  | 'json'
  | 'pdf'
  | 'matrix-csv'
  | 'participant-csv'
  | 'participant-json';

export const ExportCenter: React.FC<ExportCenterProps> = ({ study }) => {
  const analytics = useMemo(() => computeStudyAnalytics(study), [study]);
  const [selectedParticipantId, setSelectedParticipantId] = useState<string>(
    study.responses[0]?.id ?? ''
  );
  const [loadingKey, setLoadingKey] = useState<ExportKey | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const selectedParticipant = useMemo(
    () =>
      study.responses.find((r) => r.id === selectedParticipantId) ??
      study.responses[0] ??
      null,
    [study.responses, selectedParticipantId]
  );

  const runExport = async (key: ExportKey, label: string, fn: () => void | Promise<void>) => {
    setLoadingKey(key);
    setFeedback(null);
    try {
      await Promise.resolve(fn());
      setFeedback({ type: 'success', message: `${label} downloaded successfully.` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export failed.';
      setFeedback({ type: 'error', message: `${label} failed: ${msg}` });
    } finally {
      setLoadingKey(null);
    }
  };

  const hasResponses = study.responses.length > 0;
  const hasCompleted = analytics.overview.completedCount > 0;

  return (
    <div className="space-y-6">
      {study.origin === 'demo' && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-amber-900 dark:text-amber-200">
          <Sparkles className="w-5 h-5 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="text-sm">
            <span className="font-semibold">Demo Data — Sample E-commerce Study.</span>{' '}
            Exports generated from this study reflect the sample dataset.
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Study Export Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Complete CSV */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mb-3">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Complete Results CSV
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Flat table with Participant, Status, Duration, Category, and Card columns for
              all {study.responses.length} response{study.responses.length === 1 ? '' : 's'}.
            </p>
          </div>
          <button
            type="button"
            disabled={!hasResponses || loadingKey !== null}
            onClick={() => runExport('csv', 'Complete Results CSV', () => exportStudyCSV(study))}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {loadingKey === 'csv' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Download CSV
          </button>
        </div>

        {/* Excel XLSX */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 mb-3">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Excel Workbook (.xlsx)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Multi-sheet workbook containing Overview, Participant Responses, Similarity
              Matrix, and Category Analysis.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingKey !== null}
            onClick={() =>
              runExport('xlsx', 'Excel Workbook', () => exportStudyXLSX(study, analytics))
            }
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {loadingKey === 'xlsx' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Download XLSX
          </button>
        </div>

        {/* Full PDF Research Report */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mb-3">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              PDF Research Report
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Executive report with study info, methodology, card inventory, category
              tables, similarity summary, findings, and recommendations.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingKey !== null}
            onClick={() =>
              runExport('pdf', 'PDF Research Report', () =>
                exportStudyPDF(study, analytics)
              )
            }
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {loadingKey === 'pdf' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Generate PDF Report
          </button>
        </div>

        {/* Similarity Matrix CSV */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 mb-3">
              <Grid3X3 className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Similarity Matrix CSV
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              N × N pairwise co-occurrence percentage matrix across {study.cards.length}{' '}
              cards ({analytics.overview.completedCount} completed sorts).
            </p>
          </div>
          <button
            type="button"
            disabled={!hasCompleted || loadingKey !== null}
            onClick={() =>
              runExport('matrix-csv', 'Similarity Matrix CSV', () =>
                exportSimilarityMatrixCSV(study, analytics)
              )
            }
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {loadingKey === 'matrix-csv' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Download Matrix CSV
          </button>
        </div>

        {/* Complete JSON */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 mb-3">
              <FileCode2 className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Raw Study JSON
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Full portable study definition, cards, categories, and all participant
              responses for backup or custom scripts.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingKey !== null}
            onClick={() => runExport('json', 'Raw Study JSON', () => exportStudyJSON(study))}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {loadingKey === 'json' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Download JSON
          </button>
        </div>

        {/* Individual Participant Export */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 mb-3">
              <UserCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Individual Participant
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select a specific participant to export their individual sort as CSV or JSON.
            </p>
            <select
              value={selectedParticipant?.id ?? ''}
              onChange={(e) => setSelectedParticipantId(e.target.value)}
              disabled={!hasResponses}
              className="mt-3 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-50"
            >
              {!hasResponses ? (
                <option value="">No participants yet</option>
              ) : (
                study.responses.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.participantLabel} ({r.completed ? 'Completed' : 'Incomplete'})
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!selectedParticipant || loadingKey !== null}
              onClick={() =>
                selectedParticipant &&
                runExport('participant-csv', `${selectedParticipant.participantLabel} CSV`, () =>
                  exportParticipantCSV(study, selectedParticipant)
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              disabled={!selectedParticipant || loadingKey !== null}
              onClick={() =>
                selectedParticipant &&
                runExport('participant-json', `${selectedParticipant.participantLabel} JSON`, () =>
                  exportParticipantJSON(study, selectedParticipant)
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
