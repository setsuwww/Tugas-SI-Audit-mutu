import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { getDosenKelasData } from "@/lib/dosen-queries";
import { KelasBuktiManagement } from "@/components/dosen/kelas/kelas-bukti-management";

export const instant = false;

export default async function DosenKelasPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id || session.user.role !== "dosen") {
    redirect("/login");
  }

  const { kelasList, checklistOptions } = getDosenKelasData(session.user.id);

  return (
    <KelasBuktiManagement
      kelasList={kelasList}
      checklistOptions={checklistOptions}
    />
  );
}
