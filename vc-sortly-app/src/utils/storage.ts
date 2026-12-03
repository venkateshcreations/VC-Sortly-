import type {
  CardItem,
  CategoryItem,
  ParticipantResponse,
  SortingDraft,
  SortingMethod,
  Study,
  StudyOrigin,
} from '../types/study';

export const STUDIES_STORAGE_KEY = 'vc_sortly_studies_v1';
export const DRAFTS_STORAGE_KEY = 'vc_sortly_drafts_v1';
export const THEME_STORAGE_KEY = 'vc_sortly_theme_v1';

export type ThemeMode = 'light' | 'dark';

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `${prefix}-${timePart}-${randomPart}`;
}

export function loadStudies(): Study[] {
  try {
    const raw = localStorage.getItem(STUDIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is Study => isValidStudyShape(item));
  } catch {
    return [];
  }
}

export function saveStudies(studies: Study[]): void {
  try {
    localStorage.setItem(STUDIES_STORAGE_KEY, JSON.stringify(studies));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function upsertStudy(study: Study): Study[] {
  const existing = loadStudies();
  const index = existing.findIndex((s) => s.id === study.id);
  const next =
    index >= 0
      ? existing.map((s, idx) => (idx === index ? study : s))
      : [study, ...existing];
  saveStudies(next);
  return next;
}

export function duplicateStudy(study: Study): Study {
  const now = new Date().toISOString();
  const copy: Study = {
    ...study,
    id: generateId('study'),
    title: `${study.title} (Copy)`,
    origin: 'local',
    createdAt: now,
    updatedAt: now,
    shareId: undefined,
    sharedAt: undefined,
    cards: study.cards.map((card) => ({ ...card })),
    categories: study.categories.map((cat) => ({ ...cat })),
    responses: study.responses.map((resp) => ({
      ...resp,
      categories: resp.categories.map((c) => ({ ...c, cardIds: [...c.cardIds] })),
      uncategorizedCardIds: [...resp.uncategorizedCardIds],
      renamedCards: resp.renamedCards ? { ...resp.renamedCards } : undefined,
    })),
  };

  const existing = loadStudies();
  saveStudies([copy, ...existing]);
  return copy;
}

export function deleteStudy(studyId: string): Study[] {
  const existing = loadStudies();
  const next = existing.filter((s) => s.id !== studyId);
  saveStudies(next);
  deleteDraft(studyId);
  return next;
}

export function loadDrafts(): Record<string, SortingDraft> {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, SortingDraft>;
  } catch {
    return {};
  }
}

export function loadDraft(studyId: string): SortingDraft | null {
  const drafts = loadDrafts();
  return drafts[studyId] ?? null;
}

export function saveDraft(draft: SortingDraft): void {
  try {
    const drafts = loadDrafts();
    drafts[draft.studyId] = draft;
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore storage quota errors
  }
}

export function deleteDraft(studyId: string): void {
  try {
    const drafts = loadDrafts();
    if (studyId in drafts) {
      delete drafts[studyId];
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

const VALID_METHODS: readonly SortingMethod[] = ['open', 'closed', 'hybrid'];
const VALID_ORIGINS: readonly StudyOrigin[] = ['local', 'shared', 'demo'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidCardItem(value: unknown): value is CardItem {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string' && value.id.trim().length > 0 && typeof value.label === 'string';
}

function isValidCategoryItem(value: unknown): value is CategoryItem {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string' && value.id.trim().length > 0 && typeof value.name === 'string';
}

function isValidStudyShape(value: unknown): value is Study {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || !value.id.trim()) return false;
  if (typeof value.title !== 'string' || !value.title.trim()) return false;
  if (!VALID_METHODS.includes(value.method as SortingMethod)) return false;
  if (!Array.isArray(value.cards) || !value.cards.every(isValidCardItem)) return false;
  if (!Array.isArray(value.categories) || !value.categories.every(isValidCategoryItem)) return false;
  if (!Array.isArray(value.responses)) return false;
  return true;
}

export type ImportStudyResult =
  | { ok: true; study: Study }
  | { ok: false; error: string };

export function parseImportedStudyJson(jsonText: string): ImportStudyResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please select a valid VC-Sortly .json export.' };
  }

  // Support both direct Study object and wrapped { study: Study } export packages
  const candidate =
    isRecord(parsed) && 'study' in parsed && isRecord(parsed.study) ? parsed.study : parsed;

  if (!isValidStudyShape(candidate)) {
    return {
      ok: false,
      error:
        'The JSON structure does not match a valid VC-Sortly study (missing title, method, cards, categories, or responses).',
    };
  }

  const now = new Date().toISOString();
  const normalizedResponses: ParticipantResponse[] = candidate.responses.filter(
    (resp): resp is ParticipantResponse =>
      isRecord(resp) &&
      typeof resp.id === 'string' &&
      typeof resp.participantLabel === 'string' &&
      Array.isArray(resp.categories) &&
      Array.isArray(resp.uncategorizedCardIds)
  );

  const origin: StudyOrigin = VALID_ORIGINS.includes(candidate.origin) ? 'local' : 'local';

  const importedStudy: Study = {
    id: generateId('study'),
    title: candidate.title.trim(),
    description: typeof candidate.description === 'string' ? candidate.description : '',
    instructions:
      typeof candidate.instructions === 'string' && candidate.instructions.trim()
        ? candidate.instructions
        : 'Group the cards into categories that make the most sense to you.',
    method: candidate.method,
    origin,
    createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : now,
    updatedAt: now,
    cards: candidate.cards.map((c) => ({
      id: c.id,
      label: c.label,
      description: typeof c.description === 'string' ? c.description : undefined,
    })),
    categories: candidate.categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      isPredefined: Boolean(cat.isPredefined),
    })),
    maxCards: typeof candidate.maxCards === 'number' ? candidate.maxCards : undefined,
    allowCardRename: Boolean(candidate.allowCardRename),
    allowCategoryRename:
      typeof candidate.allowCategoryRename === 'boolean' ? candidate.allowCategoryRename : true,
    responses: normalizedResponses,
  };

  return { ok: true, study: importedStudy };
}
