import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user } from "@/db/schema/core";

import { eq } from "drizzle-orm";
import { LayoutDashboardAuditor } from "@/components/auditor/layout-dashboard-auditor";

export default async function AuditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/login");
  }

  const [currentUser] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      aktif: user.aktif,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  if (!currentUser || !currentUser.aktif) {
    redirect("/login");
  }

  if (currentUser.role !== "auditor") {
    redirect("/dashboard");
  }

  return (
    <LayoutDashboardAuditor
      user={{
        name: currentUser.name,
        email: currentUser.email,
      }}
    >
      {children}
    </LayoutDashboardAuditor>
  );
}
