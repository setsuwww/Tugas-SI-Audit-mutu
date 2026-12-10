
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { LayoutDashboardAdmin } from "@/components/admin/layout-dashboard-admin";

export const instant = false;

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "admin") {
    redirect("/dashboard");
  }

  return (
    <LayoutDashboardAdmin
      user={{
        name: session.user.name,
        email: session.user.email,
      }}
    >
      {children}
    </LayoutDashboardAdmin>
  );
}
