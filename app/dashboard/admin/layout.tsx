"use client";

import { AuthGuard } from "@/components/firebase/auth-guard";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { LayoutDashboardAdmin } from "@/components/admin/layout-dashboard-admin";

function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const { user, profile } = useFirebase();
  return (
    <LayoutDashboardAdmin
      user={{
        name: profile?.name || user?.displayName || "Administrator",
        email: user?.email || "",
      }}
    >
      {children}
    </LayoutDashboardAdmin>
  );
}

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </AuthGuard>
  );
}
