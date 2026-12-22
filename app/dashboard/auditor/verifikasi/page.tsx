import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { and, desc, eq, inArray } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db";

import { user } from "@/db/schema/core";
import { kelas, mataKuliah } from "@/db/schema/akademik";
import {
  audit,
  temuan,
  tindakanKorektif,
  verifikasi,
} from "@/db/schema/audit";

import { VerifikasiManagement } from "@/components/auditor/verifikasi/verifikasi-management";

export const instant = false;

export default async function VerifikasiPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/login");
  }

  const [auditor] = await db
    .select({
      id: user.id,
      role: user.role,
      aktif: user.aktif,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  if (!auditor || auditor.role !== "auditor" || !auditor.aktif) {
    redirect("/dashboard");
  }

  const rows = await db
    .select({
      tindakanId: tindakanKorektif.id,
      akarMasalah: tindakanKorektif.akarMasalah,
      koreksi: tindakanKorektif.koreksi,
      tindakanPencegahan: tindakanKorektif.tindakanPencegahan,
      statusTindakan: tindakanKorektif.status,
      batasWaktu: tindakanKorektif.batasWaktu,
      diajukanPada: tindakanKorektif.diajukanPada,
      selesaiPada: tindakanKorektif.selesaiPada,

      temuanId: temuan.id,
      kodeTemuan: temuan.kode,
      kategori: temuan.kategori,
      deskripsiTemuan: temuan.deskripsi,
      akibat: temuan.akibat,
      rekomendasi: temuan.rekomendasi,
      statusTemuan: temuan.status,
      tenggat: temuan.tenggat,

      auditId: audit.id,
      statusAudit: audit.status,
      kelasId: kelas.id,
      namaKelas: kelas.namaKelas,
      dosenId: kelas.dosenId,

      namaMataKuliah: mataKuliah.nama,
      namaDosen: user.name,
      penanggungJawabId: tindakanKorektif.penanggungJawabId,
    })
    .from(tindakanKorektif)
    .innerJoin(temuan, eq(tindakanKorektif.temuanId, temuan.id))
    .innerJoin(audit, eq(temuan.auditId, audit.id))
    .innerJoin(kelas, eq(audit.kelasId, kelas.id))
    .innerJoin(mataKuliah, eq(kelas.mataKuliahId, mataKuliah.id))
    .innerJoin(user, eq(kelas.dosenId, user.id))
    .where(eq(audit.auditorId, auditor.id))
    .orderBy(desc(tindakanKorektif.updatedAt));

  const verificationRows = rows.length
    ? await db
        .select({
          id: verifikasi.id,
          tindakanId: verifikasi.tindakanId,
          hasil: verifikasi.hasil,
          catatan: verifikasi.catatan,
          createdAt: verifikasi.createdAt,
          namaVerifikator: user.name,
        })
        .from(verifikasi)
        .innerJoin(user, eq(verifikasi.verifikatorId, user.id))
        .where(
          inArray(
            verifikasi.tindakanId,
            rows.map((row) => row.tindakanId),
          ),
        )
        .orderBy(desc(verifikasi.createdAt))
    : [];

  const verificationMap = new Map<
    string,
    (typeof verificationRows)[number][]
  >();

  for (const item of verificationRows) {
    const current = verificationMap.get(item.tindakanId) ?? [];
    current.push(item);
    verificationMap.set(item.tindakanId, current);
  }

  const actions = rows.map((row) => ({
    ...row,
    verifikasi:
      verificationMap.get(row.tindakanId)?.map((item) => ({
        id: item.id,
        hasil: item.hasil,
        catatan: item.catatan,
        createdAt: item.createdAt.toISOString(),
        namaVerifikator: item.namaVerifikator,
      })) ?? [],
  }));

  return (
    <VerifikasiManagement
      actions={actions.map((item) => ({
        ...item,
        batasWaktu: item.batasWaktu,
        tenggat: item.tenggat,
        diajukanPada: item.diajukanPada?.toISOString() ?? null,
        selesaiPada: item.selesaiPada?.toISOString() ?? null,
        verifikasi: item.verifikasi,
      }))}
    />
  );
}
