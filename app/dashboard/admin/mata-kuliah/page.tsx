import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { mataKuliah, prodi } from "@/db/schema";
import { MataKuliahManagement } from "@/components/admin/mata-kuliah/mata-kuliah-management";

export const instant = false;

export default async function MataKuliahPage() {
  const [items, prodis] = await Promise.all([
    db
      .select({
        id: mataKuliah.id,
        kode: mataKuliah.kode,
        nama: mataKuliah.nama,
        sks: mataKuliah.sks,
        semesterPaket: mataKuliah.semesterPaket,
        prodiId: mataKuliah.prodiId,
        prodiNama: prodi.nama,
        prodiKode: prodi.kode,
        deskripsi: mataKuliah.deskripsi,
        aktif: mataKuliah.aktif,
      })
      .from(mataKuliah)
      .innerJoin(prodi, eq(mataKuliah.prodiId, prodi.id))
      .orderBy(asc(mataKuliah.kode)),

    db
      .select({
        id: prodi.id,
        kode: prodi.kode,
        nama: prodi.nama,
      })
      .from(prodi)
      .orderBy(asc(prodi.kode)),
  ]);

  return <MataKuliahManagement items={items} prodis={prodis} />;
}
