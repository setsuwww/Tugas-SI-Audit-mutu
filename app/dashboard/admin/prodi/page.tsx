import { asc } from "drizzle-orm";

import { db } from "@/db";
import { prodi } from "@/db/schema";

import { ProdiManagement } from "@/components/admin/prodi/prodi-management";

export const instant = false;

export default async function ProdiPage() {
  const prodis = await db
    .select({
      id: prodi.id,
      kode: prodi.kode,
      nama: prodi.nama,
    })
    .from(prodi)
    .orderBy(asc(prodi.kode));

  return <ProdiManagement prodis={prodis} />;
}
