"use client";

import { ShieldCheck } from "lucide-react";
import { AuthGuard } from "@/components/firebase/auth-guard";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { LogoutButton } from "@/components/shared/logout-button";

function MahasiswaLayoutInner({ children }: { children: React.ReactNode }) {
  const { user, profile, privateInfo } = useFirebase();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-sm bg-slate-900 text-white">
              <ShieldCheck size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                SIPMI — Portal Mahasiswa
              </p>
              <p className="text-xs text-slate-500">
                {profile?.name || user?.displayName || user?.email}
                {privateInfo?.nidnNim ? ` • NIM ${privateInfo.nidnNim}` : ""}
              </p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

export default function MahasiswaLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <AuthGuard allowedRoles={["mahasiswa", "admin"]}>
      <MahasiswaLayoutInner>{children}</MahasiswaLayoutInner>
    </AuthGuard>
  );
}
