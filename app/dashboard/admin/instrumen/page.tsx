
import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { instrumen, standarMutu } from "@/db/schema";
import { InstrumenManagement } from "@/components/admin/instrumen/instrumen-management";

export const instant = false;

export default async function InstrumenPage() {
  const [items, standards] = await Promise.all([
    db
      .select({
        id: instrumen.id,
        standarId: instrumen.standarId,
        standarKode: standarMutu.kode,
        standarNama: standarMutu.nama,
        kode: instrumen.kode,
        kategori: instrumen.kategori,
        pertanyaan: instrumen.pertanyaan,
        panduanBukti: instrumen.panduanBukti,
        bobot: instrumen.bobot,
        wajibBukti: instrumen.wajibBukti,
        urutan: instrumen.urutan,
        aktif: instrumen.aktif,
      })
      .from(instrumen)
      .innerJoin(standarMutu, eq(instrumen.standarId, standarMutu.id))
      .orderBy(asc(standarMutu.kode), asc(instrumen.urutan), asc(instrumen.kode)),

    db
      .select({
        id: standarMutu.id,
        kode: standarMutu.kode,
        nama: standarMutu.nama,
        aktif: standarMutu.aktif,
      })
      .from(standarMutu)
      .orderBy(asc(standarMutu.kode)),
  ]);

  return <InstrumenManagement items={items} standards={standards} />;
}
