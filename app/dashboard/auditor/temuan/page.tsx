import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { and, desc, eq, inArray } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db";

import { user, periodeAkademik } from "@/db/schema/core";
import { kelas, mataKuliah } from "@/db/schema/akademik";
import {
  audit,
  auditItem,
  periodeAudit,
  temuan,
  tindakanKorektif,
  verifikasi,
} from "@/db/schema/audit";
import { instrumen } from "@/db/schema/mutu";

import { TemuanManagement } from "@/components/auditor/temuan/temuan-management";

export const instant = false;

export default async function AuditorTemuanPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/login");
  }

  const [currentUser] = await db
    .select({
      id: user.id,
      role: user.role,
      aktif: user.aktif,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  if (
    !currentUser ||
    currentUser.role !== "auditor" ||
    !currentUser.aktif
  ) {
    redirect("/dashboard");
  }

  // Audit yang ditugaskan kepada auditor.
  const auditRows = await db
    .select({
      id: audit.id,
      status: audit.status,
      kelasId: kelas.id,
      dosenId: kelas.dosenId,
      dosenNama: user.name,
      namaKelas: kelas.namaKelas,
      kodeMataKuliah: mataKuliah.kode,
      namaMataKuliah: mataKuliah.nama,
      periodeAkademikId: kelas.periodeAkademikId,
      tahunAkademik: periodeAkademik.tahun,
      semesterAkademik: periodeAkademik.semester,
      namaPeriodeAudit: periodeAudit.nama,
      batasTindakanKorektifHari:
        periodeAudit.batasTindakanKorektifHari,
    })
    .from(audit)
    .innerJoin(kelas, eq(audit.kelasId, kelas.id))
    .innerJoin(mataKuliah, eq(kelas.mataKuliahId, mataKuliah.id))
    .innerJoin(user, eq(kelas.dosenId, user.id))
    .innerJoin(
      periodeAkademik,
      eq(kelas.periodeAkademikId, periodeAkademik.id),
    )
    .innerJoin(
      periodeAudit,
      eq(audit.periodeAuditId, periodeAudit.id),
    )
    .where(eq(audit.auditorId, currentUser.id))
    .orderBy(desc(audit.createdAt));

  const auditIds = auditRows.map((item) => item.id);

  // Instrumen yang dapat dikaitkan dengan temuan baru.
  const auditItemRows =
    auditIds.length > 0
      ? await db
          .select({
            id: auditItem.id,
            auditId: auditItem.auditId,
            kode: instrumen.kode,
            pertanyaan: instrumen.pertanyaan,
          })
          .from(auditItem)
          .innerJoin(
            instrumen,
            eq(auditItem.instrumenId, instrumen.id),
          )
          .where(inArray(auditItem.auditId, auditIds))
      : [];

  // Temuan hanya dari audit milik auditor yang sedang login.
  const findingRows =
    auditIds.length > 0
      ? await db
          .select({
            id: temuan.id,
            kode: temuan.kode,
            auditId: temuan.auditId,
            auditItemId: temuan.auditItemId,
            kategori: temuan.kategori,
            deskripsi: temuan.deskripsi,
            akibat: temuan.akibat,
            rekomendasi: temuan.rekomendasi,
            status: temuan.status,
            tenggat: temuan.tenggat,
            ditutupPada: temuan.ditutupPada,
            createdAt: temuan.createdAt,

            namaKelas: kelas.namaKelas,
            dosenNama: user.name,
            dosenId: kelas.dosenId,
            kodeMataKuliah: mataKuliah.kode,
            namaMataKuliah: mataKuliah.nama,
            tahunAkademik: periodeAkademik.tahun,
            semesterAkademik: periodeAkademik.semester,
            namaPeriodeAudit: periodeAudit.nama,
          })
          .from(temuan)
          .innerJoin(audit, eq(temuan.auditId, audit.id))
          .innerJoin(kelas, eq(audit.kelasId, kelas.id))
          .innerJoin(mataKuliah, eq(kelas.mataKuliahId, mataKuliah.id))
          .innerJoin(user, eq(kelas.dosenId, user.id))
          .innerJoin(
            periodeAkademik,
            eq(kelas.periodeAkademikId, periodeAkademik.id),
          )
          .innerJoin(
            periodeAudit,
            eq(audit.periodeAuditId, periodeAudit.id),
          )
          .where(eq(audit.auditorId, currentUser.id))
          .orderBy(desc(temuan.createdAt))
      : [];

  const findingIds = findingRows.map((item) => item.id);

  // Tindakan korektif yang telah dibuat dosen.
  const actionRows =
    findingIds.length > 0
      ? await db
          .select({
            id: tindakanKorektif.id,
            temuanId: tindakanKorektif.temuanId,
            akarMasalah: tindakanKorektif.akarMasalah,
            koreksi: tindakanKorektif.koreksi,
            tindakanPencegahan: tindakanKorektif.tindakanPencegahan,
            penanggungJawabId: tindakanKorektif.penanggungJawabId,
            batasWaktu: tindakanKorektif.batasWaktu,
            status: tindakanKorektif.status,
            catatanPersetujuan: tindakanKorektif.catatanPersetujuan,
            diajukanPada: tindakanKorektif.diajukanPada,
            selesaiPada: tindakanKorektif.selesaiPada,
          })
          .from(tindakanKorektif)
          .where(inArray(tindakanKorektif.temuanId, findingIds))
          .orderBy(desc(tindakanKorektif.createdAt))
      : [];

  const personIds = [
    ...new Set(actionRows.map((item) => item.penanggungJawabId)),
  ];

  const people =
    personIds.length > 0
      ? await db
          .select({
            id: user.id,
            name: user.name,
          })
          .from(user)
          .where(inArray(user.id, personIds))
      : [];

  const personMap = new Map(
    people.map((person) => [person.id, person.name]),
  );

  const actionIds = actionRows.map((item) => item.id);

  const verificationRows =
    actionIds.length > 0
      ? await db
          .select({
            id: verifikasi.id,
            tindakanId: verifikasi.tindakanId,
            hasil: verifikasi.hasil,
            catatan: verifikasi.catatan,
            createdAt: verifikasi.createdAt,
          })
          .from(verifikasi)
          .where(inArray(verifikasi.tindakanId, actionIds))
          .orderBy(desc(verifikasi.createdAt))
      : [];

  const findings = findingRows.map((finding) => ({
    ...finding,
    tindakan: actionRows
      .filter((action) => action.temuanId === finding.id)
      .map((action) => ({
        ...action,
        penanggungJawabNama:
          personMap.get(action.penanggungJawabId) ?? "Pengguna tidak ditemukan",
        verifikasi: verificationRows.filter(
          (verification) => verification.tindakanId === action.id,
        ),
      })),
  }));

  const auditOptions = auditRows
    .filter((item) =>
      ["dijadwalkan", "berjalan"].includes(item.status),
    )
    .map((item) => ({
      id: item.id,
      label: `${item.kodeMataKuliah} — ${item.namaMataKuliah} / Kelas ${item.namaKelas}`,
      dosenNama: item.dosenNama,
      namaPeriodeAudit: item.namaPeriodeAudit,
      items: auditItemRows
        .filter((auditItem) => auditItem.auditId === item.id)
        .map((auditItem) => ({
          id: auditItem.id,
          label: `${auditItem.kode} — ${auditItem.pertanyaan}`,
        })),
    }));

  return (
    <TemuanManagement
      findings={findings}
      auditOptions={auditOptions}
    />
  );
}
