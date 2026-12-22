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
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { auth, db, googleProvider } from "@/lib/firebase";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";

export type FirebaseContextValue = {
  user: User | null;
  authReady: boolean;
  isAdminEmail: boolean;
  isSyncing: boolean;
  syncMessage: string | null;
  syncError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutGoogle: () => Promise<void>;
  syncSeedDataToFirestore: () => Promise<void>;
};

const ADMIN_EMAIL = "reactloversjsx@gmail.com";

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const ensureUserProfile = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) return;

    const userRef = doc(db, "users", firebaseUser.uid);
    const privateRef = doc(db, "users", firebaseUser.uid, "private", "info");
    const displayName = (
      firebaseUser.displayName ||
      firebaseUser.email?.split("@")[0] ||
      "Pengguna SIPMI"
    ).slice(0, 120);

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: firebaseUser.uid,
          name: displayName,
          role:
            firebaseUser.email === ADMIN_EMAIL ? "admin" : "mahasiswa",
          prodiNama: "Kesehatan Masyarakat",
          aktif: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(
          userRef,
          {
            name: displayName,
            prodiNama: snap.data().prodiNama ?? "Kesehatan Masyarakat",
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${firebaseUser.uid}`,
        firebaseUser,
      );
    }

    try {
      await setDoc(
        privateRef,
        {
          uid: firebaseUser.uid,
          email: firebaseUser.email || "",
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${firebaseUser.uid}/private/info`,
        firebaseUser,
      );
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await ensureUserProfile(nextUser);
        } catch {
          // Structured error already logged in handleFirestoreError.
        }
      }
    });
    return () => unsubscribe();
  }, [ensureUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(cred.user);
    return cred.user;
  }, [ensureUserProfile]);

  const signOutGoogle = useCallback(async () => {
    setSyncMessage(null);
    setSyncError(null);
    await signOut(auth);
  }, []);

  const syncSeedDataToFirestore = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setSyncError("Silakan masuk dengan akun Google terlebih dahulu.");
      return;
    }
    if (user.email !== ADMIN_EMAIL) {
      setSyncError("Hanya akun administrator terverifikasi yang dapat menyinkronkan data awal ke Firestore.");
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    setSyncMessage(null);

    try {
      // Batch 1: Kelas (harus ada sebelum audit/bukti/evaluasi karena aturan exists())
      const kelasBatch = writeBatch(db);
      const seedKelas = [
        {
          id: "kelas-1",
          kodeMK: "EPID-101",
          namaMK: "Dasar Epidemiologi",
          namaKelas: "A",
          sks: 3,
          prodiNama: "Kesehatan Masyarakat",
          tahunAkademik: "2026/2027",
          semester: "ganjil",
          jadwal: "Senin, 08.00 - 10.30 WIB",
          dosenId: "user-dosen-1",
          dosenNama: "Dr. Hendra Wijaya, M.Kom.",
        },
        {
          id: "kelas-2",
          kodeMK: "BIOS-204",
          namaMK: "Biostatistika Terapan",
          namaKelas: "B",
          sks: 3,
          prodiNama: "Kesehatan Masyarakat",
          tahunAkademik: "2026/2027",
          semester: "ganjil",
          jadwal: "Rabu, 13.00 - 15.30 WIB",
          dosenId: "user-dosen-1",
          dosenNama: "Dr. Hendra Wijaya, M.Kom.",
        },
        {
          id: "kelas-3",
          kodeMK: "MDK-302",
          namaMK: "Manajemen Data Kesehatan",
          namaKelas: "A",
          sks: 2,
          prodiNama: "Kesehatan Masyarakat",
          tahunAkademik: "2026/2027",
          semester: "ganjil",
          jadwal: "Jumat, 09.30 - 11.10 WIB",
          dosenId: "user-dosen-1",
          dosenNama: "Dr. Hendra Wijaya, M.Kom.",
        },
        {
          id: "kelas-4",
          kodeMK: "GKM-210",
          namaMK: "Gizi Kesehatan Masyarakat",
          namaKelas: "A",
          sks: 3,
          prodiNama: "Gizi",
          tahunAkademik: "2026/2027",
          semester: "ganjil",
          jadwal: "Selasa, 10.00 - 12.30 WIB",
          dosenId: "user-dosen-2",
          dosenNama: "Dr. Dewi Lestari, M.Kes.",
        },
      ];
      for (const k of seedKelas) {
        const ref = doc(db, "kelas", k.id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          kelasBatch.set(ref, {
            kodeMK: k.kodeMK,
            namaMK: k.namaMK,
            namaKelas: k.namaKelas,
            sks: k.sks,
            prodiNama: k.prodiNama,
            tahunAkademik: k.tahunAkademik,
            semester: k.semester,
            jadwal: k.jadwal,
            dosenId: k.dosenId,
            dosenNama: k.dosenNama,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await kelasBatch.commit();

      // Batch 2: Audit
      const auditBatch = writeBatch(db);
      const seedAudits = [
        {
          id: "audit-1",
          kelasId: "kelas-1",
          dosenId: "user-dosen-1",
          auditorId: "user-auditor-1",
          periodeAuditNama: "AMI Ganjil 2026/2027",
          status: "selesai",
          skor: 75,
          kesimpulan:
            "Pelaksanaan pembelajaran berjalan baik dan RPS tersedia lengkap. Perlu rubrik penilaian tugas.",
        },
        {
          id: "audit-2",
          kelasId: "kelas-2",
          dosenId: "user-dosen-1",
          auditorId: "user-auditor-1",
          periodeAuditNama: "AMI Ganjil 2026/2027",
          status: "berjalan",
          skor: 83.3,
          kesimpulan: "Dokumentasi nilai UTS sedang menunggu verifikasi akhir.",
        },
        {
          id: "audit-3",
          kelasId: "kelas-3",
          dosenId: "user-dosen-1",
          auditorId: "user-auditor-1",
          periodeAuditNama: "AMI Ganjil 2026/2027",
          status: "dijadwalkan",
        },
        {
          id: "audit-4",
          kelasId: "kelas-4",
          dosenId: "user-dosen-2",
          auditorId: "user-auditor-1",
          periodeAuditNama: "AMI Ganjil 2026/2027",
          status: "berjalan",
          skor: 88,
          kesimpulan: "RPS dan bahan ajar lengkap, monitoring absensi berjalan tertib.",
        },
      ];
      for (const a of seedAudits) {
        const { id, ...payload } = a;
        const ref = doc(db, "audit", id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          auditBatch.set(ref, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await auditBatch.commit();

      // Batch 3: Temuan
      const temuanBatch = writeBatch(db);
      const seedTemuan = [
        {
          id: "temuan-1",
          kode: "TMN-2026-0001",
          auditId: "audit-1",
          kelasId: "kelas-1",
          dosenId: "user-dosen-1",
          auditorId: "user-auditor-1",
          kategori: "mayor",
          deskripsi:
            "Rubrik penilaian tugas kelompok belum tersedia pada arsip bukti pembelajaran.",
          rekomendasi:
            "Susun rubrik penilaian analitik lengkap sesuai bobot RPS dan unggah ke sistem.",
          status: "terbuka",
          tenggat: "2026-12-30",
        },
        {
          id: "temuan-2",
          kode: "TMN-2026-0002",
          auditId: "audit-1",
          kelasId: "kelas-1",
          dosenId: "user-dosen-1",
          auditorId: "user-auditor-1",
          kategori: "minor",
          deskripsi:
            "Berita acara perkuliahan pertemuan 9-12 belum diunggah sebagai bukti kelas.",
          rekomendasi:
            "Lengkapi dan unggah berita acara bertanda tangan perwakilan mahasiswa.",
          status: "dalam_perbaikan",
          tenggat: "2026-12-28",
        },
        {
          id: "temuan-3",
          kode: "TMN-2026-0003",
          auditId: "audit-2",
          kelasId: "kelas-2",
          dosenId: "user-dosen-1",
          auditorId: "user-auditor-1",
          kategori: "observasi",
          deskripsi: "Pembahasan hasil UTS terlambat 5 hari dari jadwal akademik.",
          rekomendasi: "Buat jadwal pengembalian nilai maksimal 7 hari kerja.",
          status: "menunggu_verifikasi",
          tenggat: "2026-12-26",
        },
      ];
      for (const t of seedTemuan) {
        const ref = doc(db, "temuan", t.id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          const { id, ...payload } = t;
          temuanBatch.set(doc(db, "temuan", id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await temuanBatch.commit();

      // Batch 4: Log aktivitas sinkronisasi
      await setDoc(doc(db, "log_aktivitas", `sync-${Date.now()}`), {
        actorId: user.uid,
        aksi: "firestore.seed_sync",
        entitas: "system",
        entitasId: "sipmi-seed-v1",
        detail: "Sinkronisasi data awal kelas, audit, dan temuan ke Firestore.",
        createdAt: serverTimestamp(),
      });

      setSyncMessage("Data kelas, audit, dan temuan berhasil disinkronkan ke Firestore.");
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Gagal menyinkronkan ke Firestore.";
      setSyncError(msg);
      handleFirestoreError(error, OperationType.WRITE, "kelas/audit/temuan", user);
    } finally {
      setIsSyncing(false);
    }
  }, [user]);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authReady,
      isAdminEmail: user?.email === ADMIN_EMAIL && user?.emailVerified === true,
      isSyncing,
      syncMessage,
      syncError,
      signInWithGoogle,
      signOutGoogle,
      syncSeedDataToFirestore,
    }),
    [
      user,
      authReady,
      isSyncing,
      syncMessage,
      syncError,
      signInWithGoogle,
      signOutGoogle,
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
