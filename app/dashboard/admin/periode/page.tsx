
import { asc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { kelas, periodeAkademik } from "@/db/schema";
import { PeriodeManagement } from "@/components/admin/periode/periode-management";

export const instant = false;

export default async function PeriodePage() {
  const items = await db
    .select({
      id: periodeAkademik.id,
      tahun: periodeAkademik.tahun,
      semester: periodeAkademik.semester,
      aktif: periodeAkademik.aktif,
      tanggalMulai: periodeAkademik.tanggalMulai,
      tanggalSelesai: periodeAkademik.tanggalSelesai,
      jumlahKelas: sql<number>`count(${kelas.id})::int`,
    })
    .from(periodeAkademik)
    .leftJoin(
      kelas,
      eq(kelas.periodeAkademikId, periodeAkademik.id),
    )
    .groupBy(periodeAkademik.id)
    .orderBy(asc(periodeAkademik.tahun), asc(periodeAkademik.semester));

  return <PeriodeManagement items={items} />;
}
