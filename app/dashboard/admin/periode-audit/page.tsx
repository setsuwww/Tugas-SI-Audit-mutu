import { and, asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@/db";
import {
  audit,
  kelas,
  mataKuliah,
  periodeAkademik,
  periodeAudit,
  user,
} from "@/db/schema";

import { PeriodeAuditManagement } from "@/components/admin/periode-audit/periode-audit-management";

export const instant = false;

export default async function PeriodeAuditPage() {
  const dosenTable = alias(user, "dosen");

  const [
    academicPeriods,
    auditPeriods,
    classes,
    auditors,
    existingAudits,
  ] = await Promise.all([
    db
      .select({
        id: periodeAkademik.id,
        tahun: periodeAkademik.tahun,
        semester: periodeAkademik.semester,
        aktif: periodeAkademik.aktif,
      })
      .from(periodeAkademik)
      .orderBy(desc(periodeAkademik.tahun), asc(periodeAkademik.semester)),

    db
      .select({
        id: periodeAudit.id,
        nama: periodeAudit.nama,
        periodeAkademikId: periodeAudit.periodeAkademikId,
        tanggalMulai: periodeAudit.tanggalMulai,
        tanggalSelesai: periodeAudit.tanggalSelesai,
        batasTindakanKorektifHari:
          periodeAudit.batasTindakanKorektifHari,
        status: periodeAudit.status,
        catatan: periodeAudit.catatan,
        createdAt: periodeAudit.createdAt,
        tahun: periodeAkademik.tahun,
        semester: periodeAkademik.semester,
      })
      .from(periodeAudit)
      .innerJoin(
        periodeAkademik,
        eq(periodeAkademik.id, periodeAudit.periodeAkademikId),
      )
      .orderBy(desc(periodeAudit.createdAt)),
    db
      .select({
        id: kelas.id,
        namaKelas: kelas.namaKelas,
        mataKuliahId: kelas.mataKuliahId,
        periodeAkademikId: kelas.periodeAkademikId,
        dosenId: kelas.dosenId,

        dosenNama: dosenTable.name,
        mataKuliahKode: mataKuliah.kode,
        mataKuliahNama: mataKuliah.nama,
        sks: mataKuliah.sks,
      })
      .from(kelas)
      .innerJoin(
        mataKuliah,
        eq(mataKuliah.id, kelas.mataKuliahId),
      )
      .innerJoin(
        dosenTable,
        eq(dosenTable.id, kelas.dosenId),
      )
      .orderBy(asc(mataKuliah.nama), asc(kelas.namaKelas)),
    db
      .select({
        id: user.id,
        name: user.name,
        nidnNim: user.nidnNim,
      })
      .from(user)
      .where(
        and(
          eq(user.role, "auditor"),
          eq(user.aktif, true),
        ),
      )
      .orderBy(asc(user.name)),

    db
      .select({
        id: audit.id,
        periodeAuditId: audit.periodeAuditId,
        kelasId: audit.kelasId,
        auditorId: audit.auditorId,
        status: audit.status,
      })
      .from(audit),
  ]);

  return (
    <PeriodeAuditManagement
      academicPeriods={academicPeriods}
      auditPeriods={auditPeriods}
      classes={classes}
      auditors={auditors}
      existingAudits={existingAudits}
    />
  );
}
