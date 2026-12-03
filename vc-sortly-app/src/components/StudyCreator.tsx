import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  FileText,
  Layers,
  Eye,
  Play,
  AlertCircle,
  Sparkles,
  ListPlus,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type { CardItem, CategoryItem, SortingMethod, Study } from '../types/study';
import { PRACTICE_TEMPLATES, type PracticeTemplate } from '../data/practiceTemplates';

export interface StudyCreatorProps {
  study: Study;
  onChange: (updated: Study) => void;
  onPreview: () => void;
  onGoToParticipate: () => void;
  activeSubTab: 'setup' | 'cards';
  onSubTabChange: (tab: 'setup' | 'cards') => void;
}

const METHOD_OPTIONS: {
  value: SortingMethod;
  title: string;
  subtitle: string;
  description: string;
}[] = [
  {
    value: 'open',
    title: 'Open Card Sort',
    subtitle: 'Generative & Exploratory',
    description:
      'Participants create and name their own groups from scratch. Ideal for discovering natural mental models.',
  },
  {
    value: 'closed',
    title: 'Closed Card Sort',
    subtitle: 'Evaluative & Structured',
    description:
      'Participants sort cards into your predefined categories only. Ideal for validating an existing taxonomy.',
  },
  {
    value: 'hybrid',
    title: 'Hybrid Card Sort',
    subtitle: 'Guided + Flexible',
    description:
      'Participants start with your predefined categories and can also create new custom groups if needed.',
  },
];

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const StudyCreator: React.FC<StudyCreatorProps> = ({
  study,
  onChange,
  onPreview,
  onGoToParticipate,
  activeSubTab,
  onSubTabChange,
}) => {
  const [titleTouched, setTitleTouched] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Single card form
  const [newCardLabel, setNewCardLabel] = useState('');
  const [newCardDescription, setNewCardDescription] = useState('');

  // Inline card edit
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editCardLabel, setEditCardLabel] = useState('');
  const [editCardDescription, setEditCardDescription] = useState('');

  // Bulk import modal
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  // Practice templates modal
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  const handleApplyPracticeTemplate = (template: PracticeTemplate) => {
    const templateCards: CardItem[] = template.cards.map((c) => ({
      id: createId('card'),
      label: c.label,
      description: c.description,
    }));
    const templateCategories: CategoryItem[] = template.categories.map((name) => ({
      id: createId('cat'),
      name,
      isPredefined: true,
    }));

    updateStudy({
      title:
        study.title.trim() === '' || study.title === 'Untitled Card Sort Study'
          ? `${template.name} (Practice)`
          : study.title,
      method: template.method,
      cards: templateCards,
      categories: template.method === 'open' ? [] : templateCategories,
    });
    setShowTemplateModal(false);
  };

  // Predefined category form
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');

  const updateStudy = (patch: Partial<Study>) => {
    setValidationError(null);
    onChange({
      ...study,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const isTitleValid = study.title.trim().length > 0;
  const cardCount = study.cards.length;
  const maxCards = study.maxCards && study.maxCards > 0 ? study.maxCards : undefined;
  const isOverLimit = maxCards !== undefined && cardCount > maxCards;
  const progressPercent = maxCards ? Math.min(100, Math.round((cardCount / maxCards) * 100)) : 0;

  // Bulk parse preview
  const existingLabelsLower = new Set(study.cards.map((c) => c.label.trim().toLowerCase()));
  const rawBulkLines = bulkText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const seenInBulk = new Set<string>();
  const parsedBulkPreview = rawBulkLines.reduce<{
    uniqueToAdd: string[];
    duplicateCount: number;
  }>(
    (acc, line) => {
      const lower = line.toLowerCase();
      const isDuplicate = existingLabelsLower.has(lower) || seenInBulk.has(lower);
      if (isDuplicate && skipDuplicates) {
        acc.duplicateCount += 1;
      } else {
        seenInBulk.add(lower);
        acc.uniqueToAdd.push(line);
      }
      return acc;
    },
    { uniqueToAdd: [], duplicateCount: 0 }
  );

  const handleAddSingleCard = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const label = newCardLabel.trim();
    if (!label) return;

    const card: CardItem = {
      id: createId('card'),
      label,
      description: newCardDescription.trim() || undefined,
    };

    updateStudy({ cards: [...study.cards, card] });
    setNewCardLabel('');
    setNewCardDescription('');
  };

  const handleStartEditCard = (card: CardItem) => {
    setEditingCardId(card.id);
    setEditCardLabel(card.label);
    setEditCardDescription(card.description ?? '');
  };

  const handleSaveEditCard = (cardId: string) => {
    const trimmed = editCardLabel.trim();
    if (!trimmed) return;
    updateStudy({
      cards: study.cards.map((c) =>
        c.id === cardId
          ? { ...c, label: trimmed, description: editCardDescription.trim() || undefined }
          : c
      ),
    });
    setEditingCardId(null);
  };

  const handleDeleteCard = (cardId: string) => {
    updateStudy({
      cards: study.cards.filter((c) => c.id !== cardId),
    });
    if (editingCardId === cardId) setEditingCardId(null);
  };

  const handleConfirmBulkAdd = () => {
    if (parsedBulkPreview.uniqueToAdd.length === 0) return;
    const newCards: CardItem[] = parsedBulkPreview.uniqueToAdd.map((label) => ({
      id: createId('card'),
      label,
    }));
    updateStudy({ cards: [...study.cards, ...newCards] });
    setBulkText('');
    setShowBulkModal(false);
  };

  const handleAddCategory = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const name = newCategoryName.trim();
    if (!name) return;

    const category: CategoryItem = {
      id: createId('cat'),
      name,
      isPredefined: true,
    };
    updateStudy({ categories: [...study.categories, category] });
    setNewCategoryName('');
  };

  const handleStartEditCategory = (cat: CategoryItem) => {
    setEditingCategoryId(cat.id);
    setEditCategoryName(cat.name);
  };

  const handleSaveEditCategory = (catId: string) => {
    const trimmed = editCategoryName.trim();
    if (!trimmed) return;
    updateStudy({
      categories: study.categories.map((c) => (c.id === catId ? { ...c, name: trimmed } : c)),
    });
    setEditingCategoryId(null);
  };

  const handleDeleteCategory = (catId: string) => {
    updateStudy({
      categories: study.categories.filter((c) => c.id !== catId),
    });
    if (editingCategoryId === catId) setEditingCategoryId(null);
  };

  const validateBeforeLaunch = (): boolean => {
    setTitleTouched(true);
    if (!study.title.trim()) {
      setValidationError('Please enter a study name in Setup before continuing.');
      onSubTabChange('setup');
      return false;
    }
    if (study.cards.length === 0) {
      setValidationError('Please add at least one card before previewing or starting.');
      onSubTabChange('cards');
      return false;
    }
    if (study.method === 'closed' && study.categories.length === 0) {
      setValidationError(
        'Closed card sorting requires at least one predefined category. Add a category or switch to Open/Hybrid.'
      );
      onSubTabChange('cards');
      return false;
    }
    setValidationError(null);
    return true;
  };

  const handlePreviewClick = () => {
    if (validateBeforeLaunch()) onPreview();
  };

  const handleStartClick = () => {
    if (validateBeforeLaunch()) onGoToParticipate();
  };

  return (
    <div className="space-y-6">
      {/* Top Sub-tab Navigation & Launch Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start">
          <button
            type="button"
            onClick={() => onSubTabChange('setup')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeSubTab === 'setup'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            1. Study Setup
          </button>
          <button
            type="button"
            onClick={() => onSubTabChange('cards')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeSubTab === 'cards'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            2. Cards & Categories
            <span className="ml-1 inline-flex items-center justify-center px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300">
              {cardCount}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePreviewClick}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Eye className="w-4 h-4" />
            Preview Study
          </button>
          <button
            type="button"
            onClick={handleStartClick}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
          >
            <Play className="w-4 h-4" />
            Start Sorting
          </button>
        </div>
      </div>

      {/* Validation Banner */}
      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          <div className="flex-1 text-sm font-medium">{validationError}</div>
          <button
            type="button"
            onClick={() => setValidationError(null)}
            aria-label="Dismiss error"
            className="text-rose-500 hover:text-rose-700 dark:hover:text-rose-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SETUP TAB */}
      {activeSubTab === 'setup' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Study Details & Configuration
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Define your study title, participant instructions, and card sorting method.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5">
            {/* Study Name */}
            <div>
              <label
                htmlFor="study-title-input"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Study Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="study-title-input"
                type="text"
                value={study.title}
                onChange={(e) => updateStudy({ title: e.target.value })}
                onBlur={() => setTitleTouched(true)}
                placeholder="e.g., E-Commerce Navigation Architecture"
                className={`w-full px-3.5 py-2.5 rounded-lg border bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                  titleTouched && !isTitleValid
                    ? 'border-rose-400 dark:border-rose-600 focus:ring-rose-500/30'
                    : 'border-slate-300 dark:border-slate-700 focus:ring-indigo-500/30 focus:border-indigo-500'
                }`}
              />
              {titleTouched && !isTitleValid && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                  Study name is required.
                </p>
              )}
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="study-description-input"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Description <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="study-description-input"
                rows={2}
                value={study.description}
                onChange={(e) => updateStudy({ description: e.target.value })}
                placeholder="Internal notes or brief summary of what this study is evaluating..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            {/* Instructions */}
            <div>
              <label
                htmlFor="study-instructions-input"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Participant Instructions
              </label>
              <textarea
                id="study-instructions-input"
                rows={3}
                value={study.instructions}
                onChange={(e) => updateStudy({ instructions: e.target.value })}
                placeholder="Drag each card into the group that makes the most sense to you. There are no right or wrong answers."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            {/* Sorting Method Selector */}
            <div>
              <span className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">
                Sorting Method
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {METHOD_OPTIONS.map((opt) => {
                  const selected = study.method === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateStudy({ method: opt.value })}
                      className={`text-left p-4 rounded-xl border-2 transition-all ${
                        selected
                          ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-950'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white">
                          {opt.title}
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                            selected
                              ? 'border-indigo-600 dark:border-indigo-400'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {selected && (
                            <span className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                          )}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mt-0.5">
                        {opt.subtitle}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Max/Recommended Cards & Participant Permissions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label
                  htmlFor="study-max-cards"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Max / Recommended Cards{' '}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="study-max-cards"
                  type="number"
                  min={1}
                  max={200}
                  value={study.maxCards ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '') {
                      updateStudy({ maxCards: undefined });
                    } else {
                      const num = parseInt(val, 10);
                      if (!Number.isNaN(num) && num > 0) {
                        updateStudy({ maxCards: num });
                      }
                    }
                  }}
                  placeholder="e.g., 30 (leave blank for no limit)"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Research best practice is typically 20–40 cards to prevent participant fatigue.
                </p>
              </div>

              <div className="space-y-3">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Participant Permissions
                </span>

                <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-900">
                  <input
                    type="checkbox"
                    checked={Boolean(study.allowCardRename)}
                    onChange={(e) => updateStudy({ allowCardRename: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                      Allow participants to rename cards
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Lets participants suggest clearer card labels during sorting.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-900">
                  <input
                    type="checkbox"
                    checked={Boolean(study.allowCategoryRename)}
                    onChange={(e) => updateStudy({ allowCategoryRename: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                      Allow participants to rename categories
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Applies to predefined categories in Hybrid mode (Closed mode categories remain locked).
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => onSubTabChange('cards')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors"
            >
              Next: Cards & Categories
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* CARDS & CATEGORIES TAB */}
      {activeSubTab === 'cards' && (
        <div className="space-y-6">
          {/* Card Count vs Limit Indicator */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Card Count: {cardCount}
                    {maxCards ? ` / ${maxCards} recommended` : ''}
                  </span>
                  {isOverLimit && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Exceeds recommended limit
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {cardCount === 0
                    ? 'Add cards below for participants to sort.'
                    : maxCards
                      ? isOverLimit
                        ? `You have ${cardCount - maxCards} more card(s) than your recommended limit.`
                        : `${maxCards - cardCount} slot(s) remaining before reaching your recommended limit.`
                      : 'No card limit set.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSubTabChange('setup')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Setup
                </button>
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  Load Practice Template
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                >
                  <ListPlus className="w-4 h-4" />
                  Bulk Add Cards
                </button>
              </div>
            </div>

            {maxCards && (
              <div className="mt-3 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isOverLimit ? 'bg-amber-500' : 'bg-indigo-600 dark:bg-indigo-500'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Cards Column (2/3 width on desktop) */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Cards ({cardCount})
                </h3>
              </div>

              {/* Add Single Card Form */}
              <form
                onSubmit={handleAddSingleCard}
                className="flex flex-col sm:flex-row gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <input
                  type="text"
                  value={newCardLabel}
                  onChange={(e) => setNewCardLabel(e.target.value)}
                  placeholder="Card label (e.g., Order History)"
                  aria-label="New card label"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <input
                  type="text"
                  value={newCardDescription}
                  onChange={(e) => setNewCardDescription(e.target.value)}
                  placeholder="Optional description"
                  aria-label="New card description"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <button
                  type="submit"
                  disabled={!newCardLabel.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add Card
                </button>
              </form>

              {/* Cards List */}
              {study.cards.length === 0 ? (
                <div className="text-center py-10 px-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  <Sparkles className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    No cards yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Add cards one by one above or use Bulk Add to paste a list.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[480px] overflow-y-auto pr-1">
                  {study.cards.map((card, index) => {
                    const isEditing = editingCardId === card.id;
                    return (
                      <li key={card.id} className="py-2.5">
                        {isEditing ? (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-indigo-300 dark:border-indigo-700">
                            <input
                              type="text"
                              value={editCardLabel}
                              onChange={(e) => setEditCardLabel(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEditCard(card.id);
                                if (e.key === 'Escape') setEditingCardId(null);
                              }}
                              aria-label="Edit card label"
                              autoFocus
                              className="flex-1 px-2.5 py-1.5 text-sm rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                            <input
                              type="text"
                              value={editCardDescription}
                              onChange={(e) => setEditCardDescription(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEditCard(card.id);
                                if (e.key === 'Escape') setEditingCardId(null);
                              }}
                              placeholder="Optional description"
                              aria-label="Edit card description"
                              className="flex-1 px-2.5 py-1.5 text-sm rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                            <div className="flex items-center gap-1 justify-end">
                              <button
                                type="button"
                                onClick={() => handleSaveEditCard(card.id)}
                                aria-label="Save card"
                                className="p-1.5 rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCardId(null)}
                                aria-label="Cancel edit"
                                className="p-1.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-3 group px-2 py-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span className="text-xs font-mono text-slate-400 dark:text-slate-500 mt-0.5 w-5 shrink-0">
                                {index + 1}.
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-white break-words">
                                  {card.label}
                                </p>
                                {card.description && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                                    {card.description}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleStartEditCard(card)}
                                aria-label={`Edit ${card.label}`}
                                className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCard(card.id)}
                                aria-label={`Delete ${card.label}`}
                                className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Categories Column (1/3 width on desktop) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Predefined Categories
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {study.method === 'open'
                    ? 'Disabled for Open Card Sort.'
                    : study.method === 'closed'
                      ? 'Required for Closed Card Sort.'
                      : 'Optional starting categories for Hybrid Sort.'}
                </p>
              </div>

              {study.method === 'open' ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  In <strong>Open Card Sorting</strong>, participants start with a blank canvas and
                  create their own category names. Switch to <strong>Closed</strong> or{' '}
                  <strong>Hybrid</strong> in Setup if you want to provide predefined categories.
                </div>
              ) : (
                <>
                  <form onSubmit={handleAddCategory} className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Category name..."
                      aria-label="New category name"
                      className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                    />
                    <button
                      type="submit"
                      disabled={!newCategoryName.trim()}
                      className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      Add
                    </button>
                  </form>

                  {study.categories.length === 0 ? (
                    <div className="text-center py-8 px-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {study.method === 'closed'
                          ? 'Add at least 1 predefined category for Closed sorting.'
                          : 'No predefined categories yet. Participants can still create their own.'}
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[400px] overflow-y-auto">
                      {study.categories.map((cat) => {
                        const isEditing = editingCategoryId === cat.id;
                        return (
                          <li key={cat.id} className="py-2">
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={editCategoryName}
                                  onChange={(e) => setEditCategoryName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveEditCategory(cat.id);
                                    if (e.key === 'Escape') setEditingCategoryId(null);
                                  }}
                                  aria-label="Edit category name"
                                  autoFocus
                                  className="flex-1 min-w-0 px-2.5 py-1 text-sm rounded border border-indigo-400 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveEditCategory(cat.id)}
                                  aria-label="Save category"
                                  className="p-1.5 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCategoryId(null)}
                                  aria-label="Cancel category edit"
                                  className="p-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-2 px-1.5 py-1 rounded hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                                  {cat.name}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditCategory(cat)}
                                    aria-label={`Edit ${cat.name}`}
                                    className="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCategory(cat.id)}
                                    aria-label={`Delete ${cat.name}`}
                                    className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BULK ADD MODAL */}
      {showBulkModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3
                id="bulk-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Bulk Add Cards
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="bulk-cards-textarea"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Paste cards (one card per line)
                </label>
                <textarea
                  id="bulk-cards-textarea"
                  rows={8}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'Dashboard\nUser Profile\nBilling & Invoices\nNotification Settings'}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  autoFocus
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Skip duplicate card labels
                </label>

                <div className="text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {parsedBulkPreview.uniqueToAdd.length}
                  </span>{' '}
                  to add
                  {parsedBulkPreview.duplicateCount > 0 && (
                    <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                      ({parsedBulkPreview.duplicateCount} duplicate
                      {parsedBulkPreview.duplicateCount === 1 ? '' : 's'} skipped)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={parsedBulkPreview.uniqueToAdd.length === 0}
                onClick={handleConfirmBulkAdd}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white"
              >
                Add {parsedBulkPreview.uniqueToAdd.length} Card
                {parsedBulkPreview.uniqueToAdd.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Practice Template Modal */}
      {showTemplateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="template-modal-title"
        >
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3
                  id="template-modal-title"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Load Practice Template
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                aria-label="Close practice template modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Choose a starter template to pre-fill cards and categories for practice. Existing cards in this study will be replaced; participant responses stay at 0.
              </p>

              <div className="space-y-2.5">
                {PRACTICE_TEMPLATES.map((template) => (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => handleApplyPracticeTemplate(template)}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {template.name}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 capitalize">
                        {template.method} · {template.cards.length} cards
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {template.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
