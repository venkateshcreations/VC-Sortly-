import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { CollisionDetection, DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import {
  Undo2,
  Redo2,
  RotateCcw,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Send,
  CheckCircle2,
  Eye,
  ArrowLeft,
  GripVertical,
  FolderPlus,
  BarChart3,
  RefreshCw,
  Info,
} from 'lucide-react';
import type {
  CardItem,
  ParticipantResponse,
  SortingDraft,
  SortingGroup,
  Study,
} from '../types/study';

export interface CardSorterProps {
  study: Study;
  isPreview?: boolean;
  onSubmitResponse: (response: ParticipantResponse) => void;
  onExitPreview?: () => void;
  onViewResults?: () => void;
}

const DRAFTS_STORAGE_KEY = 'vc_sortly_drafts_v1';

interface SortingSnapshot {
  groups: SortingGroup[];
  unsortedCardIds: string[];
  renamedCards: Record<string, string>;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function buildInitialSnapshot(study: Study): SortingSnapshot {
  const groups: SortingGroup[] =
    study.method === 'open'
      ? []
      : study.categories.map((cat) => ({
          id: cat.id,
          name: cat.name,
          isPredefined: true,
          cardIds: [],
        }));

  return {
    groups,
    unsortedCardIds: study.cards.map((c) => c.id),
    renamedCards: {},
  };
}

function reconcileDraft(study: Study, draft: SortingDraft): SortingSnapshot {
  const validCardIds = new Set(study.cards.map((c) => c.id));
  const assignedCardIds = new Set<string>();

  let groups: SortingGroup[];
  if (study.method === 'open') {
    groups = draft.groups.map((g) => ({
      ...g,
      isPredefined: false,
      cardIds: g.cardIds.filter((id) => {
        if (!validCardIds.has(id) || assignedCardIds.has(id)) return false;
        assignedCardIds.add(id);
        return true;
      }),
    }));
  } else {
    const draftGroupMap = new Map(draft.groups.map((g) => [g.id, g]));
    const predefinedGroups: SortingGroup[] = study.categories.map((cat) => {
      const existing = draftGroupMap.get(cat.id);
      const cardIds = existing
        ? existing.cardIds.filter((id) => {
            if (!validCardIds.has(id) || assignedCardIds.has(id)) return false;
            assignedCardIds.add(id);
            return true;
          })
        : [];
      return {
        id: cat.id,
        name: existing ? existing.name : cat.name,
        isPredefined: true,
        cardIds,
      };
    });

    if (study.method === 'hybrid') {
      const predefinedIds = new Set(study.categories.map((c) => c.id));
      const customGroups = draft.groups
        .filter((g) => !g.isPredefined && !predefinedIds.has(g.id))
        .map((g) => ({
          ...g,
          isPredefined: false,
          cardIds: g.cardIds.filter((id) => {
            if (!validCardIds.has(id) || assignedCardIds.has(id)) return false;
            assignedCardIds.add(id);
            return true;
          }),
        }));
      groups = [...predefinedGroups, ...customGroups];
    } else {
      groups = predefinedGroups;
    }
  }

  const unsortedCardIds: string[] = [];
  for (const id of draft.unsortedCardIds) {
    if (validCardIds.has(id) && !assignedCardIds.has(id)) {
      assignedCardIds.add(id);
      unsortedCardIds.push(id);
    }
  }
  for (const card of study.cards) {
    if (!assignedCardIds.has(card.id)) {
      assignedCardIds.add(card.id);
      unsortedCardIds.push(card.id);
    }
  }

  const renamedCards: Record<string, string> = {};
  for (const [cardId, label] of Object.entries(draft.renamedCards ?? {})) {
    if (validCardIds.has(cardId) && label.trim()) {
      renamedCards[cardId] = label;
    }
  }

  return { groups, unsortedCardIds, renamedCards };
}

function readDraftFromStorage(studyId: string): SortingDraft | null {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, SortingDraft>;
    return parsed[studyId] ?? null;
  } catch {
    return null;
  }
}

function writeDraftToStorage(draft: SortingDraft): void {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, SortingDraft>) : {};
    parsed[draft.studyId] = draft;
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function clearDraftFromStorage(studyId: string): void {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, SortingDraft>;
    delete parsed[studyId];
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore
  }
}

const collisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) return pointerCollisions;
  return closestCorners(args);
};

interface DraggableCardProps {
  card: CardItem;
  displayLabel: string;
  currentContainerId: string;
  groups: SortingGroup[];
  allowRename: boolean;
  onMoveCard: (cardId: string, targetContainerId: string) => void;
  onRenameCard: (cardId: string, newLabel: string) => void;
}

const DraggableCard: React.FC<DraggableCardProps> = ({
  card,
  displayLabel,
  currentContainerId,
  groups,
  allowRename,
  onMoveCard,
  onRenameCard,
}) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: card.id,
  });

  const [isEditing, setIsEditing] = useState(false);
  const [draftLabel, setDraftLabel] = useState(displayLabel);

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;

  const handleSaveRename = () => {
    const trimmed = draftLabel.trim();
    if (trimmed) {
      onRenameCard(card.id, trimmed);
    } else {
      setDraftLabel(displayLabel);
    }
    setIsEditing(false);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`group relative rounded-xl border bg-white dark:bg-slate-900 p-3 shadow-xs transition-all select-none touch-none ${
        isDragging
          ? 'opacity-35 border-indigo-400 dark:border-indigo-500'
          : 'border-slate-200 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-indigo-600 hover:shadow-sm cursor-grab active:cursor-grabbing'
      }`}
    >
      <div className="flex items-start gap-2">
        <GripVertical
          className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-400 shrink-0 mt-0.5"
          aria-hidden="true"
        />

        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div
              className="flex items-center gap-1"
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                value={draftLabel}
                onChange={(e) => setDraftLabel(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') handleSaveRename();
                  if (e.key === 'Escape') {
                    setDraftLabel(displayLabel);
                    setIsEditing(false);
                  }
                }}
                aria-label="Rename card"
                autoFocus
                className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-indigo-400 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleSaveRename}
                aria-label="Save card name"
                className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Check className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftLabel(displayLabel);
                  setIsEditing(false);
                }}
                aria-label="Cancel rename"
                className="p-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-1.5">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug break-words">
                {displayLabel}
              </p>
              {allowRename && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDraftLabel(displayLabel);
                    setIsEditing(true);
                  }}
                  aria-label={`Rename ${displayLabel}`}
                  className="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 shrink-0"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {card.description && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed break-words">
              {card.description}
            </p>
          )}

          {/* Keyboard & Mobile Accessible Move-to Dropdown */}
          <div
            className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800"
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <select
              value={currentContainerId}
              onChange={(e) => onMoveCard(card.id, e.target.value)}
              aria-label={`Move ${displayLabel} to category`}
              className="w-full text-xs px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="unsorted">Move to: Unsorted</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  Move to: {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DroppableContainerProps {
  id: string;
  children: React.ReactNode;
  className?: string;
}

const DroppableContainer: React.FC<DroppableContainerProps> = ({ id, children, className = '' }) => {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`${className} transition-colors ${
        isOver
          ? 'ring-2 ring-indigo-500 dark:ring-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/30'
          : ''
      }`}
    >
      {children}
    </div>
  );
};

export const CardSorter: React.FC<CardSorterProps> = (props) => {
  const sessionKey = `${props.study.id}:${props.isPreview ? 'preview' : 'live'}`;
  return <CardSorterWorkspace key={sessionKey} {...props} />;
};

const CardSorterWorkspace: React.FC<CardSorterProps> = ({
  study,
  isPreview = false,
  onSubmitResponse,
  onExitPreview,
  onViewResults,
}) => {
  const [snapshot, setSnapshot] = useState<SortingSnapshot>(() => {
    if (!isPreview) {
      const saved = readDraftFromStorage(study.id);
      if (saved) return reconcileDraft(study, saved);
    }
    return buildInitialSnapshot(study);
  });

  const [history, setHistory] = useState<SortingSnapshot[]>(() => [snapshot]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [startedAt, setStartedAt] = useState<string>(() => new Date().toISOString());

  // Dragging overlay state
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  // Group creation / editing
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editGroupName, setEditGroupName] = useState('');

  // Modals & completion screen
  const [showResetModal, setShowResetModal] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [participantLabel, setParticipantLabel] = useState('');
  const [submitNotes, setSubmitNotes] = useState('');
  const [submittedSummary, setSubmittedSummary] = useState<ParticipantResponse | null>(null);

  // Autosave draft
  useEffect(() => {
    if (isPreview || submittedSummary) return;
    const now = new Date().toISOString();
    const draft: SortingDraft = {
      studyId: study.id,
      groups: snapshot.groups,
      unsortedCardIds: snapshot.unsortedCardIds,
      renamedCards: snapshot.renamedCards,
      startedAt,
      updatedAt: now,
    };
    writeDraftToStorage(draft);
  }, [snapshot, study.id, isPreview, submittedSummary, startedAt]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor)
  );

  const cardMap = useMemo(() => {
    return new Map(study.cards.map((c) => [c.id, c]));
  }, [study.cards]);

  const getCardLabel = useCallback(
    (cardId: string): string => {
      return snapshot.renamedCards[cardId] ?? cardMap.get(cardId)?.label ?? 'Unknown Card';
    },
    [snapshot.renamedCards, cardMap]
  );

  const commitSnapshot = useCallback(
    (next: SortingSnapshot) => {
      setSnapshot(next);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const updated = [...sliced, next];
        if (updated.length > 80) {
          updated.shift();
          setHistoryIndex(updated.length - 1);
        } else {
          setHistoryIndex(updated.length - 1);
        }
        return updated;
      });
    },
    [historyIndex]
  );

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleUndo = () => {
    if (!canUndo) return;
    const nextIndex = historyIndex - 1;
    setHistoryIndex(nextIndex);
    setSnapshot(history[nextIndex]);
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const nextIndex = historyIndex + 1;
    setHistoryIndex(nextIndex);
    setSnapshot(history[nextIndex]);
  };

  const findCardContainer = (cardId: string): string => {
    if (snapshot.unsortedCardIds.includes(cardId)) return 'unsorted';
    const group = snapshot.groups.find((g) => g.cardIds.includes(cardId));
    return group ? group.id : 'unsorted';
  };

  const moveCard = (cardId: string, targetContainerId: string) => {
    const currentContainerId = findCardContainer(cardId);
    if (currentContainerId === targetContainerId) return;

    const nextUnsorted = snapshot.unsortedCardIds.filter((id) => id !== cardId);
    const nextGroups = snapshot.groups.map((g) => ({
      ...g,
      cardIds: g.cardIds.filter((id) => id !== cardId),
    }));

    if (targetContainerId === 'unsorted') {
      nextUnsorted.push(cardId);
    } else {
      const targetIdx = nextGroups.findIndex((g) => g.id === targetContainerId);
      if (targetIdx === -1) return;
      nextGroups[targetIdx] = {
        ...nextGroups[targetIdx],
        cardIds: [...nextGroups[targetIdx].cardIds, cardId],
      };
    }

    commitSnapshot({
      ...snapshot,
      groups: nextGroups,
      unsortedCardIds: nextUnsorted,
    });
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveCardId(null);
    const { active, over } = event;
    if (!over) return;
    const cardId = String(active.id);
    const targetId = String(over.id);
    moveCard(cardId, targetId);
  };

  // Mode permissions
  const canCreateGroup = study.method === 'open' || study.method === 'hybrid';
  const canDeleteGroup = (group: SortingGroup) =>
    study.method === 'open' || (study.method === 'hybrid' && !group.isPredefined);
  const canRenameGroup = (group: SortingGroup) => {
    if (study.method === 'closed') return false;
    if (study.method === 'open') return true;
    return !group.isPredefined || Boolean(study.allowCategoryRename);
  };

  const handleCreateGroup = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canCreateGroup) return;
    const name = newGroupName.trim();
    if (!name) return;

    const newGroup: SortingGroup = {
      id: createId('grp'),
      name,
      isPredefined: false,
      cardIds: [],
    };

    commitSnapshot({
      ...snapshot,
      groups: [...snapshot.groups, newGroup],
    });
    setNewGroupName('');
  };

  const handleStartRenameGroup = (group: SortingGroup) => {
    if (!canRenameGroup(group)) return;
    setEditingGroupId(group.id);
    setEditGroupName(group.name);
  };

  const handleSaveRenameGroup = (groupId: string) => {
    const trimmed = editGroupName.trim();
    if (trimmed) {
      commitSnapshot({
        ...snapshot,
        groups: snapshot.groups.map((g) => (g.id === groupId ? { ...g, name: trimmed } : g)),
      });
    }
    setEditingGroupId(null);
  };

  const handleDeleteGroup = (group: SortingGroup) => {
    if (!canDeleteGroup(group)) return;
    commitSnapshot({
      ...snapshot,
      groups: snapshot.groups.filter((g) => g.id !== group.id),
      unsortedCardIds: [...snapshot.unsortedCardIds, ...group.cardIds],
    });
  };

  const handleRenameCard = (cardId: string, newLabel: string) => {
    if (!study.allowCardRename) return;
    const original = cardMap.get(cardId)?.label;
    const nextRenamed = { ...snapshot.renamedCards };
    if (newLabel === original) {
      delete nextRenamed[cardId];
    } else {
      nextRenamed[cardId] = newLabel;
    }
    commitSnapshot({
      ...snapshot,
      renamedCards: nextRenamed,
    });
  };

  const handleConfirmReset = () => {
    const fresh = buildInitialSnapshot(study);
    commitSnapshot(fresh);
    setShowResetModal(false);
  };

  const handleConfirmSubmit = () => {
    const elapsedSeconds = Math.max(
      1,
      Math.round((Date.now() - new Date(startedAt).getTime()) / 1000)
    );

    const response: ParticipantResponse = {
      id: createId('resp'),
      participantLabel: participantLabel.trim() || 'Anonymous Participant',
      submittedAt: new Date().toISOString(),
      completed: true,
      durationSeconds: elapsedSeconds,
      categories: snapshot.groups.map((g) => ({
        categoryId: g.id,
        categoryName: g.name,
        isPredefined: g.isPredefined,
        cardIds: g.cardIds,
      })),
      uncategorizedCardIds: snapshot.unsortedCardIds,
      renamedCards:
        Object.keys(snapshot.renamedCards).length > 0 ? snapshot.renamedCards : undefined,
      notes: submitNotes.trim() || undefined,
    };

    if (!isPreview) {
      clearDraftFromStorage(study.id);
    }
    onSubmitResponse(response);
    setShowSubmitModal(false);
    setSubmittedSummary(response);
  };

  const handleSortAgain = () => {
    const fresh = buildInitialSnapshot(study);
    setSnapshot(fresh);
    setHistory([fresh]);
    setHistoryIndex(0);
    setSubmittedSummary(null);
    setParticipantLabel('');
    setSubmitNotes('');
    setStartedAt(new Date().toISOString());
  };

  const totalCards = study.cards.length;
  const sortedCount = totalCards - snapshot.unsortedCardIds.length;
  const progressPercent = totalCards > 0 ? Math.round((sortedCount / totalCards) * 100) : 0;

  // Completion Confirmation Screen
  if (submittedSummary) {
    const nonEmptyCategories = submittedSummary.categories.filter((c) => c.cardIds.length > 0);
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-6">
        <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isPreview ? 'Preview Sort Complete!' : 'Thank You for Sorting!'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
            {isPreview
              ? 'This was a preview session — no response was recorded to study results.'
              : 'Your card sorting response has been recorded successfully.'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-left">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Cards Sorted</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {totalCards - submittedSummary.uncategorizedCardIds.length} / {totalCards}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Groups Used</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {nonEmptyCategories.length}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Time Spent</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {submittedSummary.durationSeconds}s
            </p>
          </div>
        </div>

        {nonEmptyCategories.length > 0 && (
          <div className="text-left space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Summary by Category
            </h3>
            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
              {nonEmptyCategories.map((cat) => (
                <div
                  key={cat.categoryId}
                  className="flex items-center justify-between px-4 py-2.5 text-sm"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {cat.categoryName}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                    {cat.cardIds.length} card{cat.cardIds.length === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleSortAgain}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <RefreshCw className="w-4 h-4" />
            Sort Again
          </button>
          {onViewResults && (
            <button
              type="button"
              onClick={onViewResults}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
            >
              <BarChart3 className="w-4 h-4" />
              View Results
            </button>
          )}
          {isPreview && onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
              Exit Preview
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Preview Mode Banner */}
      {isPreview && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Eye className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Preview Mode — Responses are not saved and autosave is paused.</span>
          </div>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Exit Preview
            </button>
          )}
        </div>
      )}

      {/* Instructions & Progress Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {study.title || 'Untitled Study'}
              </h2>
              <span className="px-2 py-0.5 text-xs font-semibold uppercase tracking-wide rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                {study.method} sort
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 flex items-start gap-2">
              <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <span>
                {study.instructions.trim() ||
                  'Drag each card into a category that makes sense to you, or use the "Move to" menu on any card.'}
              </span>
            </p>
          </div>

          {/* Toolbar Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Redo2 className="w-3.5 h-3.5" />
              Redo
            </button>
            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              Submit Sorting
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Progress: {sortedCount} of {totalCards} cards sorted ({progressPercent}%)
            </span>
            {!isPreview && (
              <span className="text-slate-400 dark:text-slate-500">Draft autosaved locally</span>
            )}
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Drag & Drop Workspace */}
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Unsorted Cards Tray */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Unsorted Cards
              </h3>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {snapshot.unsortedCardIds.length}
              </span>
            </div>

            <DroppableContainer
              id="unsorted"
              className="min-h-[220px] max-h-[600px] overflow-y-auto rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-dashed border-slate-200 dark:border-slate-800 p-2.5 space-y-2.5"
            >
              {snapshot.unsortedCardIds.length === 0 ? (
                <div className="h-44 flex flex-col items-center justify-center text-center px-4 text-xs text-slate-400 dark:text-slate-500">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 mb-1.5" />
                  All cards have been sorted! Drop cards here to unassign them.
                </div>
              ) : (
                snapshot.unsortedCardIds.map((cardId) => {
                  const card = cardMap.get(cardId);
                  if (!card) return null;
                  return (
                    <DraggableCard
                      key={card.id}
                      card={card}
                      displayLabel={getCardLabel(card.id)}
                      currentContainerId="unsorted"
                      groups={snapshot.groups}
                      allowRename={Boolean(study.allowCardRename)}
                      onMoveCard={moveCard}
                      onRenameCard={handleRenameCard}
                    />
                  );
                })
              )}
            </DroppableContainer>
          </div>

          {/* Right Column: Category Groups */}
          <div className="lg:col-span-8 space-y-4">
            {/* Create Group Bar (Open & Hybrid only) */}
            {canCreateGroup && (
              <form
                onSubmit={handleCreateGroup}
                className="flex flex-col sm:flex-row gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm"
              >
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder={
                    study.method === 'open'
                      ? 'Create a new group (e.g., Account & Billing)...'
                      : 'Add a custom group...'
                  }
                  aria-label="New group name"
                  className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <button
                  type="submit"
                  disabled={!newGroupName.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shrink-0"
                >
                  <FolderPlus className="w-4 h-4" />
                  Create Group
                </button>
              </form>
            )}

            {/* Groups Grid */}
            {snapshot.groups.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
                <Plus className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No groups yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Create your first group above, then drag cards or use "Move to" to organize them.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {snapshot.groups.map((group) => {
                  const isEditingThis = editingGroupId === group.id;
                  const allowRename = canRenameGroup(group);
                  const allowDelete = canDeleteGroup(group);

                  return (
                    <div
                      key={group.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col"
                    >
                      {/* Group Header */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        {isEditingThis ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={editGroupName}
                              onChange={(e) => setEditGroupName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveRenameGroup(group.id);
                                if (e.key === 'Escape') setEditingGroupId(null);
                              }}
                              aria-label="Rename group"
                              autoFocus
                              className="flex-1 min-w-0 px-2.5 py-1 text-sm rounded border border-indigo-400 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRenameGroup(group.id)}
                              aria-label="Save group name"
                              className="p-1.5 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingGroupId(null)}
                              aria-label="Cancel group rename"
                              className="p-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 min-w-0">
                              <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {group.name}
                              </h4>
                              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shrink-0">
                                {group.cardIds.length}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {allowRename && (
                                <button
                                  type="button"
                                  onClick={() => handleStartRenameGroup(group)}
                                  aria-label={`Rename ${group.name}`}
                                  className="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {allowDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGroup(group)}
                                  aria-label={`Delete ${group.name}`}
                                  title="Delete group (cards return to Unsorted)"
                                  className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>

                      {/* Droppable Card Area */}
                      <DroppableContainer
                        id={group.id}
                        className="flex-1 min-h-[150px] rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-dashed border-slate-200 dark:border-slate-800 p-2.5 space-y-2.5"
                      >
                        {group.cardIds.length === 0 ? (
                          <div className="h-32 flex items-center justify-center text-center text-xs text-slate-400 dark:text-slate-500 px-3">
                            Drop cards here
                          </div>
                        ) : (
                          group.cardIds.map((cardId) => {
                            const card = cardMap.get(cardId);
                            if (!card) return null;
                            return (
                              <DraggableCard
                                key={card.id}
                                card={card}
                                displayLabel={getCardLabel(card.id)}
                                currentContainerId={group.id}
                                groups={snapshot.groups}
                                allowRename={Boolean(study.allowCardRename)}
                                onMoveCard={moveCard}
                                onRenameCard={handleRenameCard}
                              />
                            );
                          })
                        )}
                      </DroppableContainer>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Drag Overlay */}
        <DragOverlay>
          {activeCardId && cardMap.get(activeCardId) ? (
            <div className="rounded-xl border-2 border-indigo-500 bg-white dark:bg-slate-900 p-3 shadow-xl opacity-95 w-64">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {getCardLabel(activeCardId)}
              </p>
              {cardMap.get(activeCardId)?.description && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  {cardMap.get(activeCardId)?.description}
                </p>
              )}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Reset Confirmation Modal */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <h3
              id="reset-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Reset Card Sorting?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              This will move all cards back to Unsorted
              {study.method === 'open' ? ' and remove any custom groups you created' : ''}.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-rose-600 hover:bg-rose-700 text-white"
              >
                Reset Sorting
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit & Notes Modal */}
      {showSubmitModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3
                id="submit-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Submit Card Sort
              </h3>
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                aria-label="Close submit modal"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300">
                You sorted <strong>{sortedCount}</strong> of <strong>{totalCards}</strong> cards
                across{' '}
                <strong>
                  {snapshot.groups.filter((g) => g.cardIds.length > 0).length}
                </strong>{' '}
                group(s).
                {snapshot.unsortedCardIds.length > 0 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                    Note: {snapshot.unsortedCardIds.length} card(s) are still uncategorized. You
                    can still submit or go back to sort them.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="participant-label-input"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Your Name or Participant ID{' '}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="participant-label-input"
                  type="text"
                  value={participantLabel}
                  onChange={(e) => setParticipantLabel(e.target.value)}
                  placeholder="Anonymous Participant"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="participant-notes-input"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Brief Notes or Feedback{' '}
                  <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  id="participant-notes-input"
                  rows={3}
                  value={submitNotes}
                  onChange={(e) => setSubmitNotes(e.target.value)}
                  placeholder="Any cards that felt ambiguous or suggestions on category names..."
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Back to Sorting
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isPreview ? 'Complete Preview' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
