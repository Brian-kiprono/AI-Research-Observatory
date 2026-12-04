import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured, testFirestoreConnection } from '../../services/firebase/config.ts';
import {
  deleteAllUserWorkspaceData,
  ensureUserProfile,
  subscribeUserBookmarks,
  subscribeUserCollections,
  subscribeUserProjects,
} from '../../services/firebase/workspaceService.ts';
import type {
  ResearchBookmarkRecord,
  ResearchCollectionRecord,
  ResearchProjectRecord,
  UserProfileRecord,
} from '../../types/workspace.ts';

interface AuthContextValue {
  user: User | null;
  profile: UserProfileRecord | null;
  bookmarks: ResearchBookmarkRecord[];
  collections: ResearchCollectionRecord[];
  projects: ResearchProjectRecord[];
  loading: boolean;
  firebaseReady: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console Authentication > Sign-in method. Google sign-in is active and ready.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in popup was closed before completion.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Invalid email or password.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters.';
  }
  if (raw.includes('auth/requires-recent-login')) {
    return 'For security, please sign out and sign back in before deleting your account.';
  }
  return raw;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [bookmarks, setBookmarks] = useState<ResearchBookmarkRecord[]>([]);
  const [collections, setCollections] = useState<ResearchCollectionRecord[]>([]);
  const [projects, setProjects] = useState<ResearchProjectRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    void testFirestoreConnection();

    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setBookmarks([]);
        setCollections([]);
        setProjects([]);
        setLoading(false);
        return;
      }

      if (nextUser.emailVerified) {
        try {
          const loadedProfile = await ensureUserProfile({
            uid: nextUser.uid,
            email: nextUser.email,
            displayName: nextUser.displayName,
            photoURL: nextUser.photoURL,
          });
          setProfile(loadedProfile);
          if (loadedProfile.theme === 'light') {
            document.documentElement.classList.remove('dark');
          } else {
            document.documentElement.classList.add('dark');
          }
        } catch (err) {
          setAuthError(normalizeAuthError(err));
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Only subscribe to Firestore collections when user is authenticated & verified
  useEffect(() => {
    if (!user || !user.emailVerified) {
      return;
    }

    const unsubBookmarks = subscribeUserBookmarks(
      user.uid,
      setBookmarks,
      (err) => setAuthError(err.message),
    );
    const unsubCollections = subscribeUserCollections(
      user.uid,
      setCollections,
      (err) => setAuthError(err.message),
    );
    const unsubProjects = subscribeUserProjects(
      user.uid,
      setProjects,
      (err) => setAuthError(err.message),
    );

    return () => {
      unsubBookmarks();
      unsubCollections();
      unsubProjects();
    };
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    if (!auth) {
      setAuthError('Firebase Authentication is not configured.');
      return;
    }
    setAuthError(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(normalizeAuthError(err));
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth) {
      setAuthError('Firebase Authentication is not configured.');
      return;
    }
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(normalizeAuthError(err));
      throw err;
    }
  }, []);

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      if (!auth) {
        setAuthError('Firebase Authentication is not configured.');
        return;
      }
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await sendEmailVerification(cred.user);
      } catch (err) {
        setAuthError(normalizeAuthError(err));
        throw err;
      }
    },
    [],
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!auth) throw new Error('Firebase Authentication is not configured.');
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      setAuthError(normalizeAuthError(err));
      throw err;
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth?.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      setAuthError(normalizeAuthError(err));
    }
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    setAuthError(null);
    await signOut(auth);
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!auth?.currentUser) return;
    const uid = auth.currentUser.uid;
    setAuthError(null);
    try {
      await deleteAllUserWorkspaceData(uid);
      await deleteUser(auth.currentUser);
    } catch (err) {
      setAuthError(normalizeAuthError(err));
      throw err;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        bookmarks,
        collections,
        projects,
        loading,
        firebaseReady: isFirebaseConfigured,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        requestPasswordReset,
        resendVerificationEmail,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
