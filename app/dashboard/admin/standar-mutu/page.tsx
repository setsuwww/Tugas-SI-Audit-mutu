
import { asc } from "drizzle-orm";

import { db } from "@/db";
import { standarMutu } from "@/db/schema";
import { StandarMutuManagement } from "@/components/admin/standar-mutu/standar-mutu-management";

export const instant = false;

export default async function StandarMutuPage() {
  const items = await db
    .select({
      id: standarMutu.id,
      kode: standarMutu.kode,
      nama: standarMutu.nama,
      deskripsi: standarMutu.deskripsi,
      acuan: standarMutu.acuan,
      aktif: standarMutu.aktif,
    })
    .from(standarMutu)
    .orderBy(asc(standarMutu.kode));

  return <StandarMutuManagement items={items} />;
}
