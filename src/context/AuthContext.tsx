import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  authFetch,
  signInWithGooglePopup,
  signOutFirebase,
} from '../lib/firebase.ts';
import type { UserProfile, UserRole } from '../shared/types.ts';

export interface ProfileUpdatePayload {
  fullName: string;
  role: UserRole;
  organizationName: string;
  phone: string;
  location: string;
  ngoProfile?: {
    organizationName: string;
    registrationNumber?: string;
    serviceAreas: string;
    preferredCategories: string;
    capacityServings: number;
    contactPhone?: string;
    address: string;
    description?: string;
  };
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<UserProfile | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<UserProfile>;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadBackendProfile = useCallback(async (user: User): Promise<UserProfile | null> => {
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load your profile.');
      }
      setProfile(data.profile);
      setAuthError(null);
      return data.profile as UserProfile;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to sync account.';
      setAuthError(message);
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await loadBackendProfile(user);
      } else {
        setProfile(null);
        setAuthError(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [loadBackendProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const credential = await signInWithGooglePopup();
      const loaded = await loadBackendProfile(credential.user);
      return loaded;
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Your browser blocked the sign-in popup. Please allow popups for this site.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Sign-in failed. Please try again.',
        );
      }
      return null;
    }
  }, [loadBackendProfile]);

  const signOut = useCallback(async () => {
    await signOutFirebase();
    setProfile(null);
    setFirebaseUser(null);
    setAuthError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return null;
    return loadBackendProfile(auth.currentUser);
  }, [loadBackendProfile]);

  const updateProfile = useCallback(async (payload: ProfileUpdatePayload) => {
    const res = await authFetch('/api/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not save profile.');
    }
    setProfile(data.profile);
    return data.profile as UserProfile;
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      loading,
      authError,
      signInWithGoogle,
      signOut,
      refreshProfile,
      updateProfile,
      authFetch,
      clearAuthError,
    }),
    [
      firebaseUser,
      profile,
      loading,
      authError,
      signInWithGoogle,
      signOut,
      refreshProfile,
      updateProfile,
      clearAuthError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
