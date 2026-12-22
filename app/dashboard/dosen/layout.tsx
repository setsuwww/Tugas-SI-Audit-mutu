import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { LayoutDashboardDosen } from "@/components/dosen/layout-dashboard-dosen";

export const instant = false;

export default async function DosenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id || !session.user.aktif) {
    redirect("/login");
  }

  if (session.user.role !== "dosen") {
    redirect("/dashboard");
  }

  return (
    <LayoutDashboardDosen
      user={{
        name: session.user.name,
        email: session.user.email,
        nidn: session.user.nidnNim,
      }}
    >
      {children}
    </LayoutDashboardDosen>
  );
}
