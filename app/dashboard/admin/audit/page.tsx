import { asc, desc, eq } from "drizzle-orm";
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

import { AuditManagement } from "@/components/admin/audit/audit-management";

export const instant = false;

export default async function AuditPage() {
  const dosenTable = alias(user, "dosen");
  const auditorTable = alias(user, "auditor");

  const [periods, classes, auditors, audits] = await Promise.all([
    db
      .select({
        id: periodeAudit.id,
        nama: periodeAudit.nama,
        status: periodeAudit.status,
        periodeAkademikId: periodeAudit.periodeAkademikId,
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
        kodeMK: mataKuliah.kode,
        namaMK: mataKuliah.nama,
        sks: mataKuliah.sks,
        dosenId: kelas.dosenId,
        namaDosen: dosenTable.name,
      })
      .from(kelas)
      .innerJoin(mataKuliah, eq(mataKuliah.id, kelas.mataKuliahId))
      .innerJoin(dosenTable, eq(dosenTable.id, kelas.dosenId))
      .orderBy(asc(mataKuliah.kode), asc(kelas.namaKelas)),

    db
      .select({
        id: user.id,
        name: user.name,
        nidnNim: user.nidnNim,
      })
      .from(user)
      .where(eq(user.role, "auditor"))
      .orderBy(asc(user.name)),

    db
      .select({
        id: audit.id,
        periodeAuditId: audit.periodeAuditId,
        kelasId: audit.kelasId,
        auditorId: audit.auditorId,
        tanggalAudit: audit.tanggalAudit,
        status: audit.status,
        skor: audit.skor,
        periodeNama: periodeAudit.nama,
        tahun: periodeAkademik.tahun,
        semester: periodeAkademik.semester,
        namaKelas: kelas.namaKelas,
        kodeMK: mataKuliah.kode,
        namaMK: mataKuliah.nama,
        namaDosen: dosenTable.name,
        namaAuditor: auditorTable.name,
      })
      .from(audit)
      .innerJoin(periodeAudit, eq(periodeAudit.id, audit.periodeAuditId))
      .innerJoin(
        periodeAkademik,
        eq(periodeAkademik.id, periodeAudit.periodeAkademikId),
      )
      .innerJoin(kelas, eq(kelas.id, audit.kelasId))
      .innerJoin(mataKuliah, eq(mataKuliah.id, kelas.mataKuliahId))
      .innerJoin(dosenTable, eq(dosenTable.id, kelas.dosenId))
      .innerJoin(auditorTable, eq(auditorTable.id, audit.auditorId))
      .orderBy(desc(audit.createdAt)),
  ]);

  return (
    <AuditManagement
      periods={periods}
      classes={classes}
      auditors={auditors}
      audits={audits}
    />
  );
}
