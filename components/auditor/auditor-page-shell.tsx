"use client";

import type { ReactNode } from "react";
import { AuthGuard } from "@/components/firebase/auth-guard";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { LayoutDashboardAuditor } from "@/components/auditor/layout-dashboard-auditor";

function AuditorShellInner({ children }: { children: ReactNode }) {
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

export function AuditorPageShell({ children }: { children: ReactNode }) {
  return (
    <AuthGuard allowedRoles={["auditor", "admin"]}>
      <AuditorShellInner>{children}</AuditorShellInner>
    </AuthGuard>
  );
}
