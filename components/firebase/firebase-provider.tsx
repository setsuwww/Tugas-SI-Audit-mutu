"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, Timestamp } from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";
import { seedInitialAcademicData } from "@/lib/firestore-service";
import type { UserPrivateInfo, UserProfile } from "@/lib/sipmi-types";

export type FirebaseContextValue = {
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  authReady: boolean;
  profileLoading: boolean;
  isSyncing: boolean;
  syncMessage: string | null;
  syncError: string | null;
  signInWithGoogle: () => Promise<User>;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<User>;
  resendVerificationEmail: () => Promise<void>;
  reloadAuthUser: () => Promise<User | null>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
  syncSeedDataToFirestore: () => Promise<void>;
};

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function tsToIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string") return value;
  return null;
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const loadOrCreateProfile = useCallback(
    async (firebaseUser: User): Promise<UserProfile | null> => {
      if (!firebaseUser.emailVerified) {
        setProfile(null);
        setPrivateInfo(null);
        return null;
      }

      setProfileLoading(true);
      const userRef = doc(db, "users", firebaseUser.uid);
      const privateRef = doc(db, "users", firebaseUser.uid, "private", "info");
      const displayName = (
        firebaseUser.displayName ||
        firebaseUser.email?.split("@")[0] ||
        "Pengguna SIPMI"
      ).slice(0, 120);

      try {
        const snap = await getDoc(userRef);
        let nextProfile: UserProfile;

        if (!snap.exists()) {
          // Pengguna baru selalu dibuat sebagai role terendah ("mahasiswa").
          // Pemberian role administratif hanya melalui mekanisme aman admin/Firestore Rules.
          await setDoc(userRef, {
            uid: firebaseUser.uid,
            name: displayName,
            role: "mahasiswa",
            aktif: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          const created = await getDoc(userRef);
          const d = created.data() ?? {};
          nextProfile = {
            id: firebaseUser.uid,
            uid: firebaseUser.uid,
            name: (d.name as string) || displayName,
            role: (d.role as UserProfile["role"]) || "mahasiswa",
            prodiId: d.prodiId as string | undefined,
            prodiNama: d.prodiNama as string | undefined,
            angkatan: d.angkatan as number | undefined,
            aktif: d.aktif !== false,
            createdAt: tsToIso(d.createdAt),
            updatedAt: tsToIso(d.updatedAt),
          };
        } else {
          const d = snap.data();
          nextProfile = {
            id: firebaseUser.uid,
            uid: (d.uid as string) || firebaseUser.uid,
            name: (d.name as string) || displayName,
            role: (d.role as UserProfile["role"]) || "mahasiswa",
            prodiId: d.prodiId as string | undefined,
            prodiNama: d.prodiNama as string | undefined,
            angkatan: d.angkatan as number | undefined,
            aktif: d.aktif !== false,
            createdAt: tsToIso(d.createdAt),
            updatedAt: tsToIso(d.updatedAt),
          };
        }

        // Cek penanda admin tepercaya (/admins/{uid}) hanya untuk membaca status
        try {
          const adminMarker = await getDoc(doc(db, "admins", firebaseUser.uid));
          if (adminMarker.exists() && nextProfile.aktif) {
            nextProfile = { ...nextProfile, role: "admin" };
          }
        } catch {
          // Bukan admin atau tidak memiliki marker admins/{uid}.
        }

        // Sinkronisasi PII terisolasi di /users/{uid}/private/info
        let nextPrivate: UserPrivateInfo = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || "",
        };
        try {
          const privSnap = await getDoc(privateRef);
          if (!privSnap.exists()) {
            await setDoc(privateRef, {
              uid: firebaseUser.uid,
              email: (firebaseUser.email || "").slice(0, 160),
              updatedAt: serverTimestamp(),
            });
          } else {
            const pd = privSnap.data();
            nextPrivate = {
              uid: firebaseUser.uid,
              email: (pd.email as string) || firebaseUser.email || "",
              nidnNim: pd.nidnNim as string | undefined,
              telepon: pd.telepon as string | undefined,
              updatedAt: tsToIso(pd.updatedAt),
            };
          }
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.WRITE,
            `users/${firebaseUser.uid}/private/info`,
            firebaseUser,
          );
        }

        setProfile(nextProfile);
        setPrivateInfo(nextPrivate);
        return nextProfile;
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.GET,
          `users/${firebaseUser.uid}`,
          firebaseUser,
        );
      } finally {
        setProfileLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          await loadOrCreateProfile(nextUser);
        } catch {
          // Structured error sudah dicatat di handleFirestoreError.
        }
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setProfileLoading(false);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, [loadOrCreateProfile]);

  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    const cred = await signInWithPopup(auth, googleProvider);
    await loadOrCreateProfile(cred.user);
    return cred.user;
  }, [loadOrCreateProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      setSyncError(null);
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        await loadOrCreateProfile(cred.user);
      }
      return cred.user;
    },
    [loadOrCreateProfile],
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      setSyncError(null);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await sendEmailVerification(cred.user);
      return cred.user;
    },
    [],
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error("Anda belum login.");
    await sendEmailVerification(auth.currentUser);
  }, []);

  const reloadAuthUser = useCallback(async () => {
    if (!auth.currentUser) return null;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setUser(refreshed);
    if (refreshed.emailVerified) {
      await loadOrCreateProfile(refreshed);
    }
    return refreshed;
  }, [loadOrCreateProfile]);

  const logout = useCallback(async () => {
    setSyncMessage(null);
    setSyncError(null);
    setProfile(null);
    setPrivateInfo(null);
    await signOut(auth);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return null;
    return loadOrCreateProfile(auth.currentUser);
  }, [loadOrCreateProfile]);

  const syncSeedDataToFirestore = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setSyncError("Silakan login dengan akun terverifikasi terlebih dahulu.");
      return;
    }
    if (profile?.role !== "admin") {
      setSyncError("Hanya administrator berwenang yang dapat mengisi data master awal.");
      return;
    }
    setIsSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      await seedInitialAcademicData(user.uid);
      setSyncMessage("Data master awal berhasil dibuat di Cloud Firestore.");
    } catch (error) {
      setSyncError(
        error instanceof Error ? error.message : "Gagal menyinkronkan data awal.",
      );
    } finally {
      setIsSyncing(false);
    }
  }, [user, profile?.role]);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      profile,
      privateInfo,
      authReady,
      profileLoading,
      isSyncing,
      syncMessage,
      syncError,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerificationEmail,
      reloadAuthUser,
      logout,
      refreshProfile,
      syncSeedDataToFirestore,
    }),
    [
      user,
      profile,
      privateInfo,
      authReady,
      profileLoading,
      isSyncing,
      syncMessage,
      syncError,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      resendVerificationEmail,
      reloadAuthUser,
      logout,
      refreshProfile,
      syncSeedDataToFirestore,
    ],
  );

  return (
    <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error("useFirebase harus digunakan di dalam <FirebaseProvider>.");
  }
  return ctx;
}
