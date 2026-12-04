import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type {
  BookmarkItemType,
  ProjectAttachmentRecord,
  ResearchBookmarkRecord,
  ResearchCollectionRecord,
  ResearchProjectRecord,
  UserProfileRecord,
} from '../../types/workspace.ts';
import { sanitizeExternalUrl, toSafeFirestoreId, validateAttachmentFile } from '../../utils/security.ts';
import { db, handleFirestoreError, OperationType, storage } from './config.ts';

function timestampToIso(value: unknown): string | undefined {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return undefined;
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function clampArray(arr: string[], maxItems: number, maxItemLen = 160): string[] {
  return arr
    .map((s) => s.trim().slice(0, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export async function ensureUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): Promise<UserProfileRecord> {
  if (!db) throw new Error('Firestore is not configured.');
  const path = `users/${user.uid}`;
  const refDoc = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(refDoc);
    if (snap.exists()) {
      const d = snap.data();
      return {
        uid: String(d.uid),
        email: String(d.email ?? ''),
        displayName: String(d.displayName ?? 'Researcher'),
        photoURL: String(d.photoURL ?? ''),
        theme: d.theme === 'light' ? 'light' : 'dark',
        researchInterests: Array.isArray(d.researchInterests) ? d.researchInterests : [],
        followedInstitutions: Array.isArray(d.followedInstitutions) ? d.followedInstitutions : [],
        emailAlertsEnabled: Boolean(d.emailAlertsEnabled),
        createdAt: timestampToIso(d.createdAt),
        updatedAt: timestampToIso(d.updatedAt),
      };
    }

    const initialPayload = {
      uid: user.uid,
      email: clampString(user.email || 'researcher@observatory.local', 254),
      displayName: clampString(user.displayName || 'Researcher', 100),
      photoURL: clampString(user.photoURL || '', 512),
      theme: 'dark' as const,
      researchInterests: ['Transformer Architectures', 'Scientific Discovery Using AI'],
      followedInstitutions: [],
      emailAlertsEnabled: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(refDoc, initialPayload);
    return {
      ...initialPayload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfileRecord,
      'displayName' | 'theme' | 'researchInterests' | 'followedInstitutions' | 'emailAlertsEnabled'
    >
  >,
): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);

  const sanitized: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.displayName === 'string') {
    sanitized.displayName = clampString(updates.displayName, 100) || 'Researcher';
  }
  if (updates.theme === 'dark' || updates.theme === 'light') {
    sanitized.theme = updates.theme;
  }
  if (Array.isArray(updates.researchInterests)) {
    sanitized.researchInterests = clampArray(updates.researchInterests, 12, 80);
  }
  if (Array.isArray(updates.followedInstitutions)) {
    sanitized.followedInstitutions = clampArray(updates.followedInstitutions, 12, 100);
  }
  if (typeof updates.emailAlertsEnabled === 'boolean') {
    sanitized.emailAlertsEnabled = updates.emailAlertsEnabled;
  }

  try {
    await updateDoc(docRef, sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserBookmarks(
  uid: string,
  onData: (items: ResearchBookmarkRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  if (!db) return () => undefined;
  const colPath = `users/${uid}/bookmarks`;
  const q = query(collection(db, colPath), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          itemId: String(data.itemId),
          itemType: data.itemType as BookmarkItemType,
          title: String(data.title),
          subtitle: String(data.subtitle ?? ''),
          sourceProvider: String(data.sourceProvider),
          sourceUrl: String(data.sourceUrl),
          tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
          notes: String(data.notes ?? ''),
          collectionId: String(data.collectionId ?? ''),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    },
  );
}

export async function saveBookmark(
  uid: string,
  input: {
    itemId: string;
    itemType: BookmarkItemType;
    title: string;
    subtitle?: string;
    sourceProvider: string;
    sourceUrl: string;
    tags?: string[];
    notes?: string;
    collectionId?: string;
  },
): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const safeUrl = sanitizeExternalUrl(input.sourceUrl);
  if (!safeUrl) throw new Error('Invalid external source URL.');

  const bookmarkId = toSafeFirestoreId(`${input.itemType}_${input.itemId}`);
  const path = `users/${uid}/bookmarks/${bookmarkId}`;
  const docRef = doc(db, 'users', uid, 'bookmarks', bookmarkId);

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        tags: clampArray(input.tags ?? [], 10, 32),
        notes: clampString(input.notes ?? '', 4000),
        collectionId: clampString(input.collectionId ?? '', 128),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(docRef, {
      userId: uid,
      itemId: clampString(input.itemId, 180),
      itemType: input.itemType,
      title: clampString(input.title, 320),
      subtitle: clampString(input.subtitle ?? '', 240),
      sourceProvider: clampString(input.sourceProvider, 80),
      sourceUrl: clampString(safeUrl, 512),
      tags: clampArray(input.tags ?? [], 10, 32),
      notes: clampString(input.notes ?? '', 4000),
      collectionId: clampString(input.collectionId ?? '', 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBookmarkDetails(
  uid: string,
  bookmarkId: string,
  updates: { notes: string; tags: string[]; collectionId: string },
): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const safeId = toSafeFirestoreId(bookmarkId);
  const path = `users/${uid}/bookmarks/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'bookmarks', safeId), {
      notes: clampString(updates.notes, 4000),
      tags: clampArray(updates.tags, 10, 32),
      collectionId: clampString(updates.collectionId, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeBookmark(uid: string, bookmarkId: string): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const safeId = toSafeFirestoreId(bookmarkId);
  const path = `users/${uid}/bookmarks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserCollections(
  uid: string,
  onData: (items: ResearchCollectionRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  if (!db) return () => undefined;
  const colPath = `users/${uid}/collections`;
  const q = query(collection(db, colPath), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          name: String(data.name),
          description: String(data.description ?? ''),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    },
  );
}

export async function createCollection(
  uid: string,
  input: { name: string; description: string },
): Promise<string> {
  if (!db) throw new Error('Firestore is not configured.');
  const colId = toSafeFirestoreId(`col_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `users/${uid}/collections/${colId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'collections', colId), {
      userId: uid,
      name: clampString(input.name, 120),
      description: clampString(input.description, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return colId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCollection(uid: string, collectionId: string): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const safeId = toSafeFirestoreId(collectionId);
  const path = `users/${uid}/collections/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'collections', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserProjects(
  uid: string,
  onData: (items: ResearchProjectRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  if (!db) return () => undefined;
  const colPath = `users/${uid}/projects`;
  const q = query(collection(db, colPath), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          title: String(data.title),
          description: String(data.description ?? ''),
          status: (data.status as 'active' | 'review' | 'archived') ?? 'active',
          researchQuestions: Array.isArray(data.researchQuestions)
            ? data.researchQuestions.map(String)
            : [],
          attachedPaperIds: Array.isArray(data.attachedPaperIds)
            ? data.attachedPaperIds.map(String)
            : [],
          attachedModelIds: Array.isArray(data.attachedModelIds)
            ? data.attachedModelIds.map(String)
            : [],
          attachedDatasetIds: Array.isArray(data.attachedDatasetIds)
            ? data.attachedDatasetIds.map(String)
            : [],
          findings: String(data.findings ?? ''),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    },
  );
}

export async function createResearchProject(
  uid: string,
  input: { title: string; description: string; researchQuestions: string[] },
): Promise<string> {
  if (!db) throw new Error('Firestore is not configured.');
  const projectId = toSafeFirestoreId(`proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'projects', projectId), {
      userId: uid,
      title: clampString(input.title, 160),
      description: clampString(input.description, 2000),
      status: 'active',
      researchQuestions: clampArray(input.researchQuestions, 15, 240),
      attachedPaperIds: [],
      attachedModelIds: [],
      attachedDatasetIds: [],
      findings: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateResearchProject(
  uid: string,
  projectId: string,
  updates: Partial<
    Pick<
      ResearchProjectRecord,
      | 'title'
      | 'description'
      | 'researchQuestions'
      | 'attachedPaperIds'
      | 'attachedModelIds'
      | 'attachedDatasetIds'
      | 'findings'
      | 'status'
    >
  >,
): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const safeId = toSafeFirestoreId(projectId);
  const path = `users/${uid}/projects/${safeId}`;
  const docRef = doc(db, 'users', uid, 'projects', safeId);

  try {
    if (updates.status && Object.keys(updates).length === 1) {
      await updateDoc(docRef, {
        status: updates.status,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.title === 'string') payload.title = clampString(updates.title, 160);
    if (typeof updates.description === 'string') {
      payload.description = clampString(updates.description, 2000);
    }
    if (Array.isArray(updates.researchQuestions)) {
      payload.researchQuestions = clampArray(updates.researchQuestions, 15, 240);
    }
    if (Array.isArray(updates.attachedPaperIds)) {
      payload.attachedPaperIds = clampArray(updates.attachedPaperIds, 30, 180);
    }
    if (Array.isArray(updates.attachedModelIds)) {
      payload.attachedModelIds = clampArray(updates.attachedModelIds, 20, 180);
    }
    if (Array.isArray(updates.attachedDatasetIds)) {
      payload.attachedDatasetIds = clampArray(updates.attachedDatasetIds, 20, 180);
    }
    if (typeof updates.findings === 'string') {
      payload.findings = clampString(updates.findings, 12000);
    }

    await updateDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteResearchProject(uid: string, projectId: string): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const safeId = toSafeFirestoreId(projectId);
  const path = `users/${uid}/projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function uploadProjectAttachment(
  uid: string,
  projectId: string,
  file: File,
): Promise<ProjectAttachmentRecord> {
  if (!db || !storage) throw new Error('Firebase Storage is not configured.');

  const check = validateAttachmentFile(file);
  if (!check.valid) {
    throw new Error(check.reason ?? 'Invalid attachment file.');
  }

  const safeProjectId = toSafeFirestoreId(projectId);
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140);
  const storagePath = `users/${uid}/attachments/${safeProjectId}/${Date.now()}_${safeFileName}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, file, {
    contentType: file.type,
    customMetadata: {
      ownerUid: uid,
      projectId: safeProjectId,
    },
  });

  const attachmentId = toSafeFirestoreId(`att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const metaPath = `users/${uid}/projects/${safeProjectId}/attachments/${attachmentId}`;

  try {
    await setDoc(doc(db, 'users', uid, 'projects', safeProjectId, 'attachments', attachmentId), {
      userId: uid,
      projectId: safeProjectId,
      fileName: clampString(file.name, 160),
      contentType: file.type,
      sizeBytes: file.size,
      storagePath,
      createdAt: serverTimestamp(),
    });
    return {
      id: attachmentId,
      userId: uid,
      projectId: safeProjectId,
      fileName: file.name,
      contentType: file.type,
      sizeBytes: file.size,
      storagePath,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    // Roll back orphan storage file if Firestore metadata write is rejected
    await deleteObject(storageRef).catch(() => undefined);
    handleFirestoreError(error, OperationType.CREATE, metaPath);
  }
}

export async function listProjectAttachments(
  uid: string,
  projectId: string,
): Promise<ProjectAttachmentRecord[]> {
  if (!db) return [];
  const safeProjectId = toSafeFirestoreId(projectId);
  const path = `users/${uid}/projects/${safeProjectId}/attachments`;
  try {
    const q = query(collection(db, path), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId),
        projectId: String(data.projectId),
        fileName: String(data.fileName),
        contentType: String(data.contentType),
        sizeBytes: Number(data.sizeBytes ?? 0),
        storagePath: String(data.storagePath),
        createdAt: timestampToIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getAttachmentDownloadUrl(storagePath: string): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not configured.');
  return getDownloadURL(ref(storage, storagePath));
}

export async function exportAllUserData(uid: string): Promise<string> {
  if (!db) throw new Error('Firestore is not configured.');
  const [profileSnap, bookmarksSnap, collectionsSnap, projectsSnap] = await Promise.all([
    getDoc(doc(db, 'users', uid)),
    getDocs(query(collection(db, `users/${uid}/bookmarks`), where('userId', '==', uid))),
    getDocs(query(collection(db, `users/${uid}/collections`), where('userId', '==', uid))),
    getDocs(query(collection(db, `users/${uid}/projects`), where('userId', '==', uid))),
  ]);

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile: profileSnap.data() ?? null,
      bookmarks: bookmarksSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      collections: collectionsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      projects: projectsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    },
    null,
    2,
  );
}

export async function deleteAllUserWorkspaceData(uid: string): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const [bookmarksSnap, collectionsSnap, projectsSnap] = await Promise.all([
    getDocs(query(collection(db, `users/${uid}/bookmarks`), where('userId', '==', uid))),
    getDocs(query(collection(db, `users/${uid}/collections`), where('userId', '==', uid))),
    getDocs(query(collection(db, `users/${uid}/projects`), where('userId', '==', uid))),
  ]);

  await Promise.all([
    ...bookmarksSnap.docs.map((d) => deleteDoc(d.ref)),
    ...collectionsSnap.docs.map((d) => deleteDoc(d.ref)),
    ...projectsSnap.docs.map((d) => deleteDoc(d.ref)),
  ]);
  await deleteDoc(doc(db, 'users', uid));
}
