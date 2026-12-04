import { useCallback, useMemo } from 'react';
import { useAuth } from '../features/authentication/AuthContext.tsx';
import { removeBookmark, saveBookmark } from '../services/firebase/workspaceService.ts';
import { mapLocalBookmarksToRecords, useObservatoryStore } from '../stores/observatoryStore.ts';
import type { BookmarkItemType } from '../types/workspace.ts';
import { toSafeFirestoreId } from '../utils/security.ts';

export function useBookmarks() {
  const { user, bookmarks: cloudBookmarks } = useAuth();
  const { localBookmarks, toggleLocalBookmark } = useObservatoryStore();

  const isCloudSynced = Boolean(user && user.emailVerified);

  const bookmarks = useMemo(
    () => (isCloudSynced ? cloudBookmarks : mapLocalBookmarksToRecords(localBookmarks)),
    [isCloudSynced, cloudBookmarks, localBookmarks],
  );

  const isBookmarked = useCallback(
    (itemType: BookmarkItemType, itemId: string) => {
      const id = isCloudSynced
        ? toSafeFirestoreId(`${itemType}_${itemId}`)
        : `${itemType}_${itemId}`;
      return bookmarks.some((b) => b.id === id || (b.itemType === itemType && b.itemId === itemId));
    },
    [bookmarks, isCloudSynced],
  );

  const toggleBookmark = useCallback(
    async (item: {
      itemId: string;
      itemType: BookmarkItemType;
      title: string;
      subtitle?: string;
      sourceProvider: string;
      sourceUrl: string;
    }) => {
      if (user && user.emailVerified) {
        const bookmarkId = toSafeFirestoreId(`${item.itemType}_${item.itemId}`);
        const exists = cloudBookmarks.some((b) => b.id === bookmarkId);
        if (exists) {
          await removeBookmark(user.uid, bookmarkId);
        } else {
          await saveBookmark(user.uid, item);
        }
        return;
      }

      toggleLocalBookmark(item);
    },
    [user, cloudBookmarks, toggleLocalBookmark],
  );

  return {
    bookmarks,
    isCloudSynced,
    isBookmarked,
    toggleBookmark,
  };
}
