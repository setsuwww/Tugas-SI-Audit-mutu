import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { getDosenTindakanPageData } from "@/lib/dosen-queries";
import { TindakanManagement } from "@/components/dosen/tindakan/tindakan-management";

export const instant = false;

export default async function DosenTindakanKorektifPage({
  searchParams,
}: {
  searchParams: Promise<{ temuanId?: string; tindakanId?: string }>;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id || session.user.role !== "dosen") {
    redirect("/login");
  }

  const params = await searchParams;
  const { tindakanList, temuanSiapTindakan } = getDosenTindakanPageData(
    session.user.id,
  );

  return (
    <TindakanManagement
      tindakanList={tindakanList}
      temuanSiapTindakan={temuanSiapTindakan}
      initialTemuanId={params.temuanId}
      initialTindakanId={params.tindakanId}
    />
  );
}
