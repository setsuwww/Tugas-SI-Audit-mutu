"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MailWarning, ShieldAlert, LogOut, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { Button } from "@/components/ui/button";
import { DASHBOARD_BY_ROLE, type UserRole } from "@/lib/sipmi-types";

export function AuthGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: ReactNode;
}) {
  const router = useRouter();
  const {
    user,
    profile,
    authReady,
    profileLoading,
    resendVerificationEmail,
    reloadAuthUser,
    logout,
  } = useFirebase();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      router.replace("/login");
    }
  }, [authReady, user, router]);

  useEffect(() => {
    if (!authReady || profileLoading || !user || !user.emailVerified || !profile) return;
    if (!profile.aktif) return;
    if (!allowedRoles.includes(profile.role)) {
      router.replace(DASHBOARD_BY_ROLE[profile.role] || "/login");
    }
  }, [authReady, profileLoading, user, profile, allowedRoles, router]);

  if (!authReady || !user || (user.emailVerified && (profileLoading || !profile))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="size-5 animate-spin text-slate-700" />
          <span>Memverifikasi sesi Firebase...</span>
        </div>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md space-y-5 rounded-sm border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-sm bg-amber-50 text-amber-700">
            <MailWarning size={24} />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Verifikasi Email Diperlukan
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Kami telah mengirim tautan verifikasi ke{" "}
              <span className="font-medium text-slate-900">{user.email}</span>.
              Silakan verifikasi terlebih dahulu sebelum mengakses SIPMI.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Button
              isDisabled={busy}
              onPress={async () => {
                setBusy(true);
                try {
                  const updated = await reloadAuthUser();
                  if (updated?.emailVerified) {
                    toast.success("Email berhasil diverifikasi.");
                  } else {
                    toast.info("Email belum terverifikasi. Cek inbox/spam Anda.");
                  }
                } finally {
                  setBusy(false);
                }
              }}
              className="gap-2"
            >
              <RefreshCw size={15} />
              <span>Saya Sudah Verifikasi</span>
            </Button>
            <Button
              variant="outline"
              isDisabled={busy}
              onPress={async () => {
                setBusy(true);
                try {
                  await resendVerificationEmail();
                  toast.success("Email verifikasi ulang telah dikirim.");
                } catch {
                  toast.error("Gagal mengirim ulang email verifikasi.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Kirim Ulang Email Verifikasi
            </Button>
            <Button
              variant="outline"
              onPress={async () => {
                await logout();
                router.replace("/login");
              }}
              className="gap-2"
            >
              <LogOut size={15} />
              <span>Keluar</span>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  if (profile && !profile.aktif) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md space-y-5 rounded-sm border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-sm bg-red-50 text-red-600">
            <ShieldAlert size={24} />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Akun Dinonaktifkan
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Akun Anda ({user.email}) sedang tidak aktif. Hubungi administrator
              SIPMI untuk mengaktifkan kembali akses Anda.
            </p>
          </div>
          <Button
            variant="outline"
            className="w-full gap-2"
            onPress={async () => {
              await logout();
              router.replace("/login");
            }}
          >
            <LogOut size={15} />
            <span>Keluar</span>
          </Button>
        </div>
      </main>
    );
  }

  if (!profile || !allowedRoles.includes(profile.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="size-5 animate-spin text-slate-700" />
          <span>Mengalihkan ke halaman peran Anda...</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
