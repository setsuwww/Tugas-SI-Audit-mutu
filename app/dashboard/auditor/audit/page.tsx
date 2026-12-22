import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { and, asc, desc, eq, inArray } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db";

import { user } from "@/db/schema/core";
import { periodeAkademik } from "@/db/schema/core";
import { kelas, mataKuliah } from "@/db/schema/akademik";
import {
  audit,
  auditItem,
  periodeAudit,
  bukti,
  temuan,
} from "@/db/schema/audit";
import { instrumen } from "@/db/schema/mutu";

import { AuditManagement } from "@/components/auditor/audit/audit-management";

export const instant = false;

export default async function AuditorAuditPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/login");
  }

  const [currentUser] = await db
    .select({
      id: user.id,
      name: user.name,
      role: user.role,
      aktif: user.aktif,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  if (!currentUser || currentUser.role !== "auditor" || !currentUser.aktif) {
    redirect("/dashboard");
  }

  const assignedAudits = await db
    .select({
      id: audit.id,
      status: audit.status,
      tanggalAudit: audit.tanggalAudit,
      skor: audit.skor,
      kesimpulan: audit.kesimpulan,

      periodeAuditId: audit.periodeAuditId,
      namaPeriodeAudit: periodeAudit.nama,
      batasTindakanKorektifHari: periodeAudit.batasTindakanKorektifHari,

      kelasId: kelas.id,
      namaKelas: kelas.namaKelas,
      jadwal: kelas.jadwal,
      dosenId: kelas.dosenId,
      dosenNama: user.name,

      kodeMataKuliah: mataKuliah.kode,
      namaMataKuliah: mataKuliah.nama,

      tahunAkademik: periodeAkademik.tahun,
      semesterAkademik: periodeAkademik.semester,
    })
    .from(audit)
    .innerJoin(kelas, eq(audit.kelasId, kelas.id))
    .innerJoin(mataKuliah, eq(kelas.mataKuliahId, mataKuliah.id))
    .innerJoin(user, eq(kelas.dosenId, user.id))
    .innerJoin(periodeAkademik,eq(kelas.periodeAkademikId, periodeAkademik.id))
    .innerJoin(periodeAudit, eq(audit.periodeAuditId, periodeAudit.id))
    .where(eq(audit.auditorId, currentUser.id))
    .orderBy(desc(audit.createdAt));

  if (assignedAudits.length === 0) {
    return (
      <AuditManagement
        audits={[]}
        currentAuditorId={currentUser.id}
      />
    );
  }

  const auditIds = assignedAudits.map((item) => item.id);
  const kelasIds = [...new Set(assignedAudits.map((item) => item.kelasId))];

  const auditItems = await db
    .select({
      id: auditItem.id,
      auditId: auditItem.auditId,
      instrumenId: auditItem.instrumenId,
      hasil: auditItem.hasil,
      catatan: auditItem.catatan,

      kodeInstrumen: instrumen.kode,
      kategoriInstrumen: instrumen.kategori,
      pertanyaan: instrumen.pertanyaan,
      panduanBukti: instrumen.panduanBukti,
      bobot: instrumen.bobot,
      wajibBukti: instrumen.wajibBukti,
      urutan: instrumen.urutan,
    })
    .from(auditItem)
    .innerJoin(instrumen, eq(auditItem.instrumenId, instrumen.id))
    .where(inArray(auditItem.auditId, auditIds))
    .orderBy(asc(instrumen.urutan), asc(instrumen.kode));

  const evidence = await db
    .select({
      id: bukti.id,
      kelasId: bukti.kelasId,
      auditItemId: bukti.auditItemId,
      instrumenId: bukti.instrumenId,
      namaFile: bukti.namaFile,
      url: bukti.url,
      tipe: bukti.tipe,
      keterangan: bukti.keterangan,
      createdAt: bukti.createdAt,
    })
    .from(bukti)
    .where(inArray(bukti.kelasId, kelasIds))
    .orderBy(desc(bukti.createdAt));

  const findings = await db
    .select({
      id: temuan.id,
      auditId: temuan.auditId,
      auditItemId: temuan.auditItemId,
      kode: temuan.kode,
      kategori: temuan.kategori,
      deskripsi: temuan.deskripsi,
      akibat: temuan.akibat,
      rekomendasi: temuan.rekomendasi,
      status: temuan.status,
      tenggat: temuan.tenggat,
      createdAt: temuan.createdAt,
    })
    .from(temuan)
    .where(inArray(temuan.auditId, auditIds))
    .orderBy(desc(temuan.createdAt));

  const data = assignedAudits.map((item) => ({
    ...item,
    items: auditItems
      .filter((auditItem) => auditItem.auditId === item.id)
      .map((auditItem) => ({
        ...auditItem,
        bukti: evidence.filter(
          (file) =>
            file.kelasId === item.kelasId &&
            (
              file.auditItemId === auditItem.id ||
              file.instrumenId === auditItem.instrumenId
            ),
        ),
      })),
    temuan: findings.filter((finding) => finding.auditId === item.id),
  }));

  return (
    <AuditManagement
      audits={data}
      currentAuditorId={currentUser.id}
    />
  );
}
