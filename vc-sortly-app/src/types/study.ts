export type SortingMethod = 'open' | 'closed' | 'hybrid';

export type StudyOrigin = 'local' | 'shared' | 'demo';

export interface CardItem {
  id: string;
  label: string;
  description?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  isPredefined?: boolean;
}

export interface ParticipantCategoryResult {
  categoryId: string;
  categoryName: string;
  isPredefined: boolean;
  cardIds: string[];
}

export interface ParticipantResponse {
  id: string;
  participantLabel: string;
  submittedAt: string;
  completed: boolean;
  durationSeconds: number;
  categories: ParticipantCategoryResult[];
  uncategorizedCardIds: string[];
  renamedCards?: Record<string, string>;
  notes?: string;
}

export interface Study {
  id: string;
  title: string;
  description: string;
  instructions: string;
  method: SortingMethod;
  origin: StudyOrigin;
  createdAt: string;
  updatedAt: string;
  cards: CardItem[];
  categories: CategoryItem[];
  maxCards?: number;
  allowCardRename?: boolean;
  allowCategoryRename?: boolean;
  shareId?: string;
  sharedAt?: string;
  responses: ParticipantResponse[];
}

export interface SortingGroup {
  id: string;
  name: string;
  isPredefined: boolean;
  cardIds: string[];
}

export interface SortingDraft {
  studyId: string;
  groups: SortingGroup[];
  unsortedCardIds: string[];
  renamedCards: Record<string, string>;
  startedAt: string;
  updatedAt: string;
}

export type MainNavTab = 'home' | 'create' | 'studies' | 'sample' | 'help';
export type StudySubTab = 'setup' | 'cards' | 'preview' | 'participate' | 'results' | 'export';
