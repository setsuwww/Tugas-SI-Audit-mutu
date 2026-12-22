import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export const instant = false;

const dashboardRoutes: Record<string, string> = {
  admin: "/dashboard/admin",
  auditor: "/dashboard/auditor",
  dosen: "/dashboard/dosen",
  mahasiswa: "/dashboard/mahasiswa",
  pimpinan: "/dashboard/pimpinan",
};

export default async function DashboardRedirectPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    redirect("/login");
  }

  redirect(dashboardRoutes[session.user.role] ?? "/login");
}
