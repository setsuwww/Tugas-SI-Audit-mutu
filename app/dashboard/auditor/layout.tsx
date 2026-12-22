"use client";

import { AuthGuard } from "@/components/firebase/auth-guard";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { LayoutDashboardAuditor } from "@/components/auditor/layout-dashboard-auditor";

function AuditorLayoutInner({ children }: { children: React.ReactNode }) {
  const { user, profile } = useFirebase();
  return (
    <LayoutDashboardAuditor
      user={{
        name: profile?.name || user?.displayName || "Auditor",
        email: user?.email || "",
      }}
    >
      {children}
    </LayoutDashboardAuditor>
  );
}

export default function AuditorLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <AuthGuard allowedRoles={["auditor", "admin"]}>
      <AuditorLayoutInner>{children}</AuditorLayoutInner>
    </AuthGuard>
  );
}
