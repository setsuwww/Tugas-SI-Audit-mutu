"use client";

import { AuthGuard } from "@/components/firebase/auth-guard";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { LayoutDashboardDosen } from "@/components/dosen/layout-dashboard-dosen";

function DosenLayoutInner({ children }: { children: React.ReactNode }) {
  const { user, profile, privateInfo } = useFirebase();
  return (
    <LayoutDashboardDosen
      user={{
        name: profile?.name || user?.displayName || "Dosen",
        email: user?.email || "",
        nidn: privateInfo?.nidnNim,
      }}
    >
      {children}
    </LayoutDashboardDosen>
  );
}

export default function DosenLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <AuthGuard allowedRoles={["dosen", "admin"]}>
      <DosenLayoutInner>{children}</DosenLayoutInner>
    </AuthGuard>
  );
}
