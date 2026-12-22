import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db";
import {
  kelas,
  mataKuliah,
  periodeAkademik,
  user,
} from "@/db/schema";

import { KelasManagement } from "@/components/admin/kelas/kelas-management";

export const instant = false;

export default async function KelasPage() {
  const [items, mataKuliahOptions, periodeOptions, dosenOptions] =
    await Promise.all([
      db
        .select({
          id: kelas.id,
          mataKuliahId: kelas.mataKuliahId,
          periodeAkademikId: kelas.periodeAkademikId,
          dosenId: kelas.dosenId,
          namaKelas: kelas.namaKelas,
          kuota: kelas.kuota,
          jadwal: kelas.jadwal,
          jumlahPertemuanRencana: kelas.jumlahPertemuanRencana,
          kodeMK: mataKuliah.kode,
          namaMK: mataKuliah.nama,
          sks: mataKuliah.sks,
          prodiId: mataKuliah.prodiId,
          namaDosen: user.name,
          tahun: periodeAkademik.tahun,
          semester: periodeAkademik.semester,
        })
        .from(kelas)
        .innerJoin(mataKuliah, eq(kelas.mataKuliahId, mataKuliah.id))
        .innerJoin(periodeAkademik, eq(kelas.periodeAkademikId, periodeAkademik.id))
        .innerJoin(user, eq(kelas.dosenId, user.id))
        .orderBy(asc(periodeAkademik.tahun), asc(mataKuliah.kode)),
      db
        .select({
          id: mataKuliah.id,
          kode: mataKuliah.kode,
          nama: mataKuliah.nama,
          sks: mataKuliah.sks,
          prodiId: mataKuliah.prodiId,
        })
        .from(mataKuliah)
        .where(eq(mataKuliah.aktif, true))
        .orderBy(asc(mataKuliah.kode)),
      db
        .select({
          id: periodeAkademik.id,
          tahun: periodeAkademik.tahun,
          semester: periodeAkademik.semester,
          aktif: periodeAkademik.aktif,
        })
        .from(periodeAkademik)
        .orderBy(asc(periodeAkademik.tahun)),
      db
        .select({
          id: user.id,
          name: user.name,
          nidnNim: user.nidnNim,
          prodiId: user.prodiId,
        })
        .from(user)
        .where(and(eq(user.role, "dosen"), eq(user.aktif, true)))
        .orderBy(asc(user.name)),
    ]);

  return (
    <KelasManagement
      items={items}
      mataKuliahOptions={mataKuliahOptions}
      periodeOptions={periodeOptions}
      dosenOptions={dosenOptions}
    />
  );
}
