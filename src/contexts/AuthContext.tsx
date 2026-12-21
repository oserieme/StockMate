import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { collection, doc, getDoc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Business, BusinessFormInput, OperationType, UserProfile } from '../types';
import { auth, db, googleProvider, handleFirestoreError } from '../lib/firebase';
import {
  createBusiness as createBusinessDoc,
  deleteBusiness as deleteBusinessDoc,
  ensureUserProfile,
  setDefaultBusinessId,
  updateBusiness as updateBusinessDoc,
} from '../lib/db';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  emailVerified: boolean;
  businesses: Business[];
  businessesLoading: boolean;
  activeBusiness: Business | null;
  selectBusiness: (businessId: string) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
  createBusiness: (input: BusinessFormInput) => Promise<string>;
  updateBusiness: (businessId: string, input: BusinessFormInput) => Promise<void>;
  deleteBusiness: (businessId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ACTIVE_BIZ_KEY = 'stockmate_active_business_id';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessesLoading, setBusinessesLoading] = useState(false);
  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_BIZ_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setEmailVerified(Boolean(firebaseUser?.emailVerified));
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setBusinesses([]);
        setBusinessesLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  // Sync user profile and subscribe to owned businesses once verified
  useEffect(() => {
    if (!authReady || !uid || !user) return;

    let cancelled = false;
    setBusinessesLoading(true);

    const setupProfile = async () => {
      if (user.emailVerified) {
        try {
          await ensureUserProfile(uid, user.displayName || '', user.email || '');
          const snap = await getDoc(doc(db, 'users', uid));
          if (!cancelled && snap.exists()) {
            setProfile(snap.data() as UserProfile);
          }
        } catch (err) {
          console.error('Failed to sync user profile:', err);
        }
      }
    };
    void setupProfile();

    const bizQuery = query(
      collection(db, 'businesses'),
      where('ownerId', '==', uid),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      bizQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const list: Business[] = snapshot.docs.map((d) => {
          const data = d.data() as Omit<Business, 'id' | 'serverConfirmed'>;
          return {
            id: d.id,
            ...data,
            // Only mark confirmed once the server acknowledges the business write
            serverConfirmed: !d.metadata.hasPendingWrites && data.createdAt != null,
          };
        });
        // Sort client-side by createdAt ascending for consistent switcher order
        list.sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
          const tB = b.createdAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
          return tA - tB;
        });
        setBusinesses(list);
        setBusinessesLoading(false);

        setActiveBusinessId((current) => {
          if (current && list.some((b) => b.id === current)) {
            return current;
          }
          const next = list[0]?.id ?? null;
          try {
            if (next) localStorage.setItem(ACTIVE_BIZ_KEY, next);
            else localStorage.removeItem(ACTIVE_BIZ_KEY);
          } catch {
            // ignore storage errors
          }
          return next;
        });
      },
      (error) => {
        setBusinessesLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'businesses');
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authReady, uid, emailVerified, user]);

  const selectBusiness = useCallback(
    (businessId: string) => {
      setActiveBusinessId(businessId);
      try {
        localStorage.setItem(ACTIVE_BIZ_KEY, businessId);
      } catch {
        // ignore storage errors
      }
      if (uid && emailVerified && profile) {
        void setDefaultBusinessId(uid, businessId).catch(() => {
          // Non-blocking preference save
        });
      }
    },
    [uid, emailVerified, profile],
  );

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    await sendEmailVerification(cred.user);
    setUser(auth.currentUser);
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshVerification = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setEmailVerified(verified);
    setUser(auth.currentUser);
    return verified;
  }, []);

  const logout = useCallback(async () => {
    try {
      localStorage.removeItem(ACTIVE_BIZ_KEY);
    } catch {
      // ignore
    }
    setActiveBusinessId(null);
    await signOut(auth);
  }, []);

  const createBusiness = useCallback(
    async (input: BusinessFormInput): Promise<string> => {
      const id = await createBusinessDoc(input);
      selectBusiness(id);
      return id;
    },
    [selectBusiness],
  );

  const updateBusiness = useCallback(async (businessId: string, input: BusinessFormInput) => {
    await updateBusinessDoc(businessId, input);
  }, []);

  const deleteBusiness = useCallback(async (businessId: string) => {
    await deleteBusinessDoc(businessId);
  }, []);

  const activeBusiness =
    businesses.find((b) => b.id === activeBusinessId) ?? businesses[0] ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        emailVerified,
        businesses,
        businessesLoading,
        activeBusiness,
        selectBusiness,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resendVerification,
        refreshVerification,
        logout,
        createBusiness,
        updateBusiness,
        deleteBusiness,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
