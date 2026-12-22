"use client";

import { CloudUpload, CheckCircle2, AlertCircle } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { Button } from "@/components/ui/button";

export function FirestoreSyncCard() {
  const {
    user,
    authReady,
    isAdminEmail,
    isSyncing,
    syncMessage,
    syncError,
    signInWithGoogle,
    signOutGoogle,
    syncSeedDataToFirestore,
  } = useFirebase();

  return (
    <section className="rounded-sm border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-slate-100 text-slate-700">
            <CloudUpload size={19} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Sinkronisasi Database Firestore
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {user
                ? `Terhubung sebagai ${user.email}${isAdminEmail ? " (Administrator terverifikasi)." : "."}`
                : "Hubungkan akun Google administrator untuk menyinkronkan data awal kelas, audit, dan temuan ke Cloud Firestore."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!authReady ? null : !user ? (
            <Button
              variant="outline"
              onPress={() => void signInWithGoogle()}
            >
              Hubungkan Google
            </Button>
          ) : (
            <>
              <Button
                isDisabled={isSyncing || !isAdminEmail}
                onPress={() => void syncSeedDataToFirestore()}
              >
                {isSyncing ? "Menyinkronkan..." : "Sinkronkan Data Awal"}
              </Button>
              <Button
                variant="outline"
                isDisabled={isSyncing}
                onPress={() => void signOutGoogle()}
              >
                Putuskan
              </Button>
            </>
          )}
        </div>
      </div>

      {syncMessage && (
        <div className="mt-4 flex items-center gap-2 rounded-sm border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{syncMessage}</span>
        </div>
      )}

      {syncError && (
        <div className="mt-4 flex items-center gap-2 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
          <AlertCircle size={16} className="shrink-0" />
          <span>{syncError}</span>
        </div>
      )}
    </section>
  );
}
