import React, { useMemo, useState } from 'react';
import {
  Globe,
  HardDrive,
  Copy,
  Check,
  Download,
  Link2,
  Loader2,
  RefreshCw,
  Share2,
  ShieldCheck,
  Info,
} from 'lucide-react';
import type { Study } from '../types/study';

export interface StudySharePanelProps {
  study: Study;
  backendAvailable: boolean;
  isPublishing: boolean;
  onPublishToBackend: () => Promise<void>;
  onDownloadPackage: () => void;
  onCopyShareLink: (url: string) => void;
}

function encodeStudyToHash(study: Study): string {
  const payload = {
    id: study.id,
    title: study.title,
    description: study.description,
    instructions: study.instructions,
    method: study.method,
    cards: study.cards,
    categories: study.categories,
    maxCards: study.maxCards,
    allowCardRename: study.allowCardRename,
    allowCategoryRename: study.allowCategoryRename,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return encodeURIComponent(btoa(binary));
}

export const StudySharePanel: React.FC<StudySharePanelProps> = ({
  study,
  backendAvailable,
  isPublishing,
  onPublishToBackend,
  onDownloadPackage,
  onCopyShareLink,
}) => {
  const [copiedType, setCopiedType] = useState<'backend' | 'portable' | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';

  const backendShareUrl = study.shareId ? `${origin}/?share=${study.shareId}` : '';

  const portableUrl = useMemo(() => {
    try {
      const encoded = encodeStudyToHash(study);
      return `${origin}${pathname}#import=${encoded}`;
    } catch {
      return '';
    }
  }, [study, origin, pathname]);

  const handleCopy = (url: string, type: 'backend' | 'portable') => {
    if (!url) return;
    onCopyShareLink(url);
    setCopiedType(type);
    window.setTimeout(() => {
      setCopiedType((prev) => (prev === type ? null : prev));
    }, 2000);
  };

  const handlePublish = async () => {
    setPublishError(null);
    try {
      await onPublishToBackend();
    } catch (err) {
      setPublishError(
        err instanceof Error ? err.message : 'Failed to publish study to the backend.'
      );
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-sm space-y-6">
      {/* Header & Honest Mode Status */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Share Study & Collect Responses
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose between cross-device backend collection or serverless portable sharing.
            </p>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold self-start sm:self-auto ${
            backendAvailable
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
              : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/70'
          }`}
        >
          {backendAvailable ? (
            <>
              <Globe className="w-3.5 h-3.5" />
              Backend Connected
            </>
          ) : (
            <>
              <HardDrive className="w-3.5 h-3.5" />
              Local-Only Mode
            </>
          )}
        </div>
      </div>

      {/* Section 1: Backend Cross-Device Sharing */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Anonymous Cross-Device Share Link
            </h4>
          </div>
          {study.sharedAt && backendAvailable && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Published {new Date(study.sharedAt).toLocaleDateString()}
            </span>
          )}
        </div>

        {backendAvailable ? (
          <>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Publish this study to generate an anonymous URL. Participants on any device can open
              the link and submit responses without creating an account or logging in.
            </p>

            {publishError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
              >
                {publishError}
              </div>
            )}

            {study.shareId ? (
              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    readOnly
                    value={backendShareUrl}
                    aria-label="Backend shareable URL"
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                    className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(backendShareUrl, 'backend')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shrink-0"
                  >
                    {copiedType === 'backend' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Share Link
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Share ID: <code className="font-mono">{study.shareId}</code>
                  </span>
                  <button
                    type="button"
                    onClick={handlePublish}
                    disabled={isPublishing}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                  >
                    {isPublishing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    Sync Latest Edits
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handlePublish}
                disabled={isPublishing}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-xs transition-colors"
              >
                {isPublishing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Publishing Study...
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4" />
                    Publish Study to Get Shareable Link
                  </>
                )}
              </button>
            )}
          </>
        ) : (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <strong>Local-only mode is active.</strong> The backend server is not connected, so
              participant responses are stored only in this browser&apos;s local storage. To collect
              responses across devices via a single link, start the VC-Sortly backend server, or use
              the serverless portable options below.
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Serverless / Portable Sharing (Always Available) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Portable URL-Hash Link */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Serverless Portable Link
              </h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Embeds your study directly in the URL (<code className="font-mono">#import=...</code>
              ). Works without a backend — responses stay in the participant&apos;s local browser
              until exported.
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <input
              type="text"
              readOnly
              value={portableUrl}
              aria-label="Portable URL-hash study link"
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 truncate"
            />
            <button
              type="button"
              disabled={!portableUrl}
              onClick={() => handleCopy(portableUrl, 'portable')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              {copiedType === 'portable' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  Portable Link Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Portable Link (#import=...)
                </>
              )}
            </button>
          </div>
        </div>

        {/* Download Study Package (.json) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Download className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Study Package (.json)
              </h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Download the complete study configuration and any collected responses as a portable{' '}
              <code className="font-mono">.json</code> file for backup or importing on another
              device.
            </p>
          </div>

          <button
            type="button"
            onClick={onDownloadPackage}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Download Study Package (.json)
          </button>
        </div>
      </div>
    </div>
  );
};
