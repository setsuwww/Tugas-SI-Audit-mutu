import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { getDosenTemuanData } from "@/lib/dosen-queries";
import { TemuanList } from "@/components/dosen/temuan/temuan-list";

export const instant = false;

export default async function DosenTemuanPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id || session.user.role !== "dosen") {
    redirect("/login");
  }

  const temuanList = getDosenTemuanData(session.user.id);

  return <TemuanList temuanList={temuanList} />;
}
