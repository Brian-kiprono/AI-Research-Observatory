import { create } from 'zustand';
import type { AIModelRecord } from '../types/research.ts';
import type { BookmarkItemType, ResearchBookmarkRecord } from '../types/workspace.ts';

interface LocalSessionBookmark {
  id: string;
  itemId: string;
  itemType: BookmarkItemType;
  title: string;
  subtitle: string;
  sourceProvider: string;
  sourceUrl: string;
  notes: string;
  tags: string[];
  createdAt: string;
}

interface ObservatoryState {
  compareModels: AIModelRecord[];
  searchHistory: string[];
  localBookmarks: LocalSessionBookmark[];
  theme: 'dark' | 'light';
  toggleCompareModel: (model: AIModelRecord) => void;
  clearCompareModels: () => void;
  addSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  toggleLocalBookmark: (item: {
    itemId: string;
    itemType: BookmarkItemType;
    title: string;
    subtitle?: string;
    sourceProvider: string;
    sourceUrl: string;
  }) => void;
  updateLocalBookmarkNote: (id: string, notes: string, tags: string[]) => void;
  setTheme: (theme: 'dark' | 'light') => void;
}

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const useObservatoryStore = create<ObservatoryState>((set, get) => ({
  compareModels: [],
  searchHistory: loadJsonStorage<string[]>('aro_search_history', []),
  localBookmarks: loadJsonStorage<LocalSessionBookmark[]>('aro_local_bookmarks', []),
  theme: loadJsonStorage<'dark' | 'light'>('aro_theme', 'dark'),

  toggleCompareModel: (model) => {
    const current = get().compareModels;
    const exists = current.some((m) => m.id === model.id);
    if (exists) {
      set({ compareModels: current.filter((m) => m.id !== model.id) });
      return;
    }
    if (current.length >= 4) {
      set({ compareModels: [...current.slice(1), model] });
      return;
    }
    set({ compareModels: [...current, model] });
  },

  clearCompareModels: () => set({ compareModels: [] }),

  addSearchHistory: (query) => {
    const clean = query.trim();
    if (!clean) return;
    const next = [clean, ...get().searchHistory.filter((q) => q !== clean)].slice(0, 8);
    try {
      localStorage.setItem('aro_search_history', JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    set({ searchHistory: next });
  },

  clearSearchHistory: () => {
    try {
      localStorage.removeItem('aro_search_history');
    } catch {
      // Ignore
    }
    set({ searchHistory: [] });
  },

  toggleLocalBookmark: (item) => {
    const id = `${item.itemType}_${item.itemId}`;
    const current = get().localBookmarks;
    const exists = current.some((b) => b.id === id);
    const next = exists
      ? current.filter((b) => b.id !== id)
      : [
          {
            id,
            itemId: item.itemId,
            itemType: item.itemType,
            title: item.title,
            subtitle: item.subtitle ?? '',
            sourceProvider: item.sourceProvider,
            sourceUrl: item.sourceUrl,
            notes: '',
            tags: [],
            createdAt: new Date().toISOString(),
          },
          ...current,
        ];
    try {
      localStorage.setItem('aro_local_bookmarks', JSON.stringify(next));
    } catch {
      // Ignore
    }
    set({ localBookmarks: next });
  },

  updateLocalBookmarkNote: (id, notes, tags) => {
    const next = get().localBookmarks.map((b) =>
      b.id === id ? { ...b, notes, tags } : b,
    );
    try {
      localStorage.setItem('aro_local_bookmarks', JSON.stringify(next));
    } catch {
      // Ignore
    }
    set({ localBookmarks: next });
  },

  setTheme: (theme) => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('aro_theme', JSON.stringify(theme));
    } catch {
      // Ignore
    }
    set({ theme });
  },
}));

export function mapLocalBookmarksToRecords(
  items: LocalSessionBookmark[],
): ResearchBookmarkRecord[] {
  return items.map((b) => ({
    ...b,
    userId: 'local-session',
    collectionId: '',
  }));
}
