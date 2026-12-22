"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { DASHBOARD_BY_ROLE } from "@/lib/sipmi-types";

export default function DashboardRedirectPage() {
  const router = useRouter();
  const { user, profile, authReady, profileLoading } = useFirebase();

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!user.emailVerified) {
      router.replace("/dashboard/mahasiswa");
      return;
    }
    if (profileLoading || !profile) return;
    router.replace(DASHBOARD_BY_ROLE[profile.role] ?? "/dashboard/mahasiswa");
  }, [authReady, user, profile, profileLoading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex items-center gap-3 text-sm text-slate-600">
        <Loader2 className="size-5 animate-spin text-slate-700" />
        <span>Mengalihkan ke dashboard Anda...</span>
      </div>
    </div>
  );
}
