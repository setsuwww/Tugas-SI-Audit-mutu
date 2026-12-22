import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db";

import { user, periodeAkademik } from "@/db/schema/core";
import {
  audit,
  auditItem,
  periodeAudit,
  temuan,
  tindakanKorektif,
} from "@/db/schema/audit";
import { kelas, mataKuliah } from "@/db/schema/akademik";
import { instrumen } from "@/db/schema/mutu";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  ClipboardCheck,
  FileWarning,
  ClipboardList,
  CheckCircle2,
  Clock3,
} from "lucide-react";

import {
  saveAuditItemAction,
  completeAuditAction,
  createTemuanAction,
  verifyTindakanAction,
} from "./action";

function formatDate(value: string | Date | null) {
  if (!value) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    dijadwalkan: "Dijadwalkan",
    berjalan: "Sedang berjalan",
    menunggu_review: "Menunggu review",
    selesai: "Selesai",
    dibatalkan: "Dibatalkan",
    terbuka: "Terbuka",
    menunggu_tindakan: "Menunggu tindakan",
    dalam_perbaikan: "Dalam perbaikan",
    menunggu_verifikasi: "Menunggu verifikasi",
    ditutup: "Ditutup",
    diajukan: "Diajukan",
    dikerjakan: "Dikerjakan",
  };

  return labels[status] ?? status;
}

function statusClass(status: string) {
  if (["selesai", "ditutup", "sesuai"].includes(status)) {
    return "bg-emerald-50 text-emerald-700";
  }

  if (
    ["menunggu_review", "menunggu_verifikasi", "diajukan"].includes(status)
  ) {
    return "bg-amber-50 text-amber-700";
  }

  if (["dibatalkan", "tidak_sesuai"].includes(status)) {
    return "bg-red-50 text-red-700";
  }

  return "bg-slate-100 text-slate-700";
}

export const instant = false;

export default async function AuditorDashboardPage() {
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
    })
    .from(user)
    .where(
      and(
        eq(user.id, session.user.id),
        eq(user.role, "auditor"),
        eq(user.aktif, true),
      ),
    )
    .limit(1);

  if (!currentUser) {
    redirect("/login");
  }

  const audits = await db
    .select({
      id: audit.id,
      status: audit.status,
      skor: audit.skor,
      tanggalAudit: audit.tanggalAudit,
      kesimpulan: audit.kesimpulan,

      namaKelas: kelas.namaKelas,
      dosenId: kelas.dosenId,

      kodeMK: mataKuliah.kode,
      namaMK: mataKuliah.nama,
      sks: mataKuliah.sks,

      namaPeriodeAudit: periodeAudit.nama,
      tahun: periodeAkademik.tahun,
      semester: periodeAkademik.semester,
    })
    .from(audit)
    .innerJoin(kelas, eq(kelas.id, audit.kelasId))
    .innerJoin(mataKuliah, eq(mataKuliah.id, kelas.mataKuliahId))
    .innerJoin(
      periodeAudit,
      eq(periodeAudit.id, audit.periodeAuditId),
    )
    .innerJoin(
      periodeAkademik,
      eq(periodeAkademik.id, periodeAudit.periodeAkademikId),
    )
    .where(eq(audit.auditorId, currentUser.id))
    .orderBy(desc(audit.createdAt));

  const auditIds = audits.map((item) => item.id);

  const checklistItems =
    auditIds.length > 0
      ? await db
          .select({
            id: auditItem.id,
            auditId: auditItem.auditId,
            hasil: auditItem.hasil,
            catatan: auditItem.catatan,
            pertanyaan: instrumen.pertanyaan,
            panduanBukti: instrumen.panduanBukti,
            kategori: instrumen.kategori,
            bobot: instrumen.bobot,
          })
          .from(auditItem)
          .innerJoin(
            instrumen,
            eq(instrumen.id, auditItem.instrumenId),
          )
          .where(inArray(auditItem.auditId, auditIds))
          .orderBy(instrumen.urutan)
      : [];

  const findings =
    auditIds.length > 0
      ? await db
          .select({
            id: temuan.id,
            kode: temuan.kode,
            auditId: temuan.auditId,
            kategori: temuan.kategori,
            deskripsi: temuan.deskripsi,
            rekomendasi: temuan.rekomendasi,
            status: temuan.status,
            tenggat: temuan.tenggat,
          })
          .from(temuan)
          .where(inArray(temuan.auditId, auditIds))
          .orderBy(desc(temuan.createdAt))
      : [];

  const pendingActions =
    auditIds.length > 0
      ? await db
          .select({
            id: tindakanKorektif.id,
            temuanId: temuan.id,
            kodeTemuan: temuan.kode,
            deskripsiTemuan: temuan.deskripsi,
            akarMasalah: tindakanKorektif.akarMasalah,
            koreksi: tindakanKorektif.koreksi,
            tindakanPencegahan: tindakanKorektif.tindakanPencegahan,
            batasWaktu: tindakanKorektif.batasWaktu,
            status: tindakanKorektif.status,
            namaPenanggungJawab: user.name,
          })
          .from(tindakanKorektif)
          .innerJoin(
            temuan,
            eq(temuan.id, tindakanKorektif.temuanId),
          )
          .innerJoin(
            user,
            eq(user.id, tindakanKorektif.penanggungJawabId),
          )
          .where(
            and(
              inArray(temuan.auditId, auditIds),
              inArray(tindakanKorektif.status, ["diajukan", "selesai"]),
            ),
          )
          .orderBy(desc(tindakanKorektif.updatedAt))
      : [];

  const totalAudits = audits.length;
  const completedAudits = audits.filter(
    (item) => item.status === "selesai",
  ).length;

  const runningAudits = audits.filter(
    (item) =>
      item.status === "berjalan" ||
      item.status === "dijadwalkan",
  ).length;

  const openFindings = findings.filter(
    (item) => item.status !== "ditutup",
  ).length;

  const pendingVerification = pendingActions.length;

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm text-slate-500">
          Panel Auditor / Dashboard
        </p>

        <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Dashboard Auditor
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Selamat datang, {currentUser.name}. Berikut ringkasan tugas audit Anda.
            </p>
          </div>

          <p className="text-xs text-slate-500">
            Data diperbarui saat halaman dimuat.
          </p>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total penugasan",
            value: totalAudits,
            icon: ClipboardCheck,
          },
          {
            label: "Audit berjalan",
            value: runningAudits,
            icon: Clock3,
          },
          {
            label: "Audit selesai",
            value: completedAudits,
            icon: CheckCircle2,
          },
          {
            label: "Temuan belum ditutup",
            value: openFindings,
            icon: FileWarning,
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-sm border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{item.label}</p>
                <Icon size={18} className="text-slate-400" />
              </div>

              <p className="mt-3 text-2xl font-semibold text-slate-900">
                {item.value}
              </p>
            </div>
          );
        })}
      </section>

      <section id='audit' className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Audit Saya
          </h2>
          <p className="text-sm text-slate-500">
            Daftar kelas yang ditugaskan kepada Anda.
          </p>
        </div>

        {audits.length === 0 ? (
          <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
            <ClipboardCheck className="mx-auto text-slate-400" size={30} />
            <p className="mt-3 text-sm font-medium text-slate-800">
              Belum ada penugasan audit
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Audit akan muncul setelah administrator menetapkan Anda sebagai auditor.
            </p>
          </div>
        ) : (
          audits.map((item) => {
            const items = checklistItems.filter(
              (checklist) => checklist.auditId === item.id,
            );

            const itemFindings = findings.filter(
              (finding) => finding.auditId === item.id,
            );

            const assessedCount = items.filter(
              (checklist) => checklist.hasil !== "belum_dinilai",
            ).length;

            return (
              <article
                key={item.id}
                className="overflow-hidden rounded-sm border border-slate-200 bg-white"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        {item.kodeMK}
                      </span>

                      <span
                        className={`rounded-sm px-2 py-1 text-xs font-medium ${statusClass(item.status)}`}
                      >
                        {statusLabel(item.status)}
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-semibold text-slate-900">
                      {item.namaMK} — Kelas {item.namaKelas}
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      {item.namaPeriodeAudit} · {item.tahun} · Semester{" "}
                      {item.semester}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {item.sks} SKS · Jadwal audit:{" "}
                      {formatDate(item.tanggalAudit)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-5 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Skor audit</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {item.skor === null ? "-" : `${item.skor}/100`}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Checklist</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {assessedCount}/{items.length}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">Temuan</p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {itemFindings.length}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-6 p-5">
                  <div>
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <ClipboardList size={16} />
                      Checklist Instrumen
                    </h4>

                    {items.length === 0 ? (
                      <p className="rounded-sm bg-slate-50 p-4 text-sm text-slate-500">
                        Belum ada instrumen pada audit ini.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {items.map((checklist, index) => (
                          <form
                            key={checklist.id}
                            action={async (formData: FormData) => {
                              "use server";
                              const hasil = String(formData.get("hasil") ?? "sesuai");
                              await saveAuditItemAction({
                                auditId: String(formData.get("auditId") ?? item.id),
                                auditItemId: String(formData.get("auditItemId") ?? checklist.id),
                                hasil: hasil as
                                  | "sesuai"
                                  | "tidak_sesuai"
                                  | "observasi"
                                  | "tidak_berlaku",
                                catatan: String(formData.get("catatan") ?? ""),
                              });
                            }}
                            className="rounded-sm border border-slate-200 p-4"
                          >
                            <input
                              type="hidden"
                              name="auditId"
                              value={item.id}
                            />
                            <input
                              type="hidden"
                              name="auditItemId"
                              value={checklist.id}
                            />

                            <div className="flex flex-col justify-between gap-2 sm:flex-row">
                              <div>
                                <p className="text-xs text-slate-400">
                                  Instrumen {index + 1} ·{" "}
                                  {checklist.kategori}
                                </p>

                                <p className="mt-1 text-sm font-medium text-slate-800">
                                  {checklist.pertanyaan}
                                </p>

                                {checklist.panduanBukti && (
                                  <p className="mt-1 text-xs text-slate-500">
                                    Panduan bukti: {checklist.panduanBukti}
                                  </p>
                                )}

                                <p className="mt-1 text-xs text-slate-400">
                                  Bobot: {checklist.bobot}
                                </p>
                              </div>

                              <span
                                className={`h-fit rounded-sm px-2 py-1 text-xs font-medium ${statusClass(checklist.hasil)}`}
                              >
                                {statusLabel(checklist.hasil)}
                              </span>
                            </div>

                            {item.status !== "selesai" &&
                              item.status !== "dibatalkan" && (
                                <div className="mt-4 grid gap-3 md:grid-cols-[1fr_2fr_auto]">
                                  <div className="space-y-1">
                                    <Label>Hasil pemeriksaan</Label>
                                    <select
                                      name="hasil"
                                      defaultValue={
                                        checklist.hasil === "belum_dinilai"
                                          ? "sesuai"
                                          : checklist.hasil
                                      }
                                      className="h-10 w-full rounded-sm border border-slate-200 bg-white px-3 text-sm"
                                    >
                                      <option value="sesuai">Sesuai</option>
                                      <option value="tidak_sesuai">
                                        Tidak sesuai
                                      </option>
                                      <option value="observasi">
                                        Observasi
                                      </option>
                                      <option value="tidak_berlaku">
                                        Tidak berlaku
                                      </option>
                                    </select>
                                  </div>

                                  <div className="space-y-1">
                                    <Label>Catatan auditor</Label>
                                    <Input
                                      name="catatan"
                                      defaultValue={checklist.catatan ?? ""}
                                      placeholder="Catatan hasil pemeriksaan..."
                                    />
                                  </div>

                                  <div className="flex items-end">
                                    <Button type="submit" size="sm">
                                      Simpan
                                    </Button>
                                  </div>
                                </div>
                              )}
                          </form>
                        ))}
                      </div>
                    )}
                  </div>

                  {item.status !== "selesai" &&
                    item.status !== "dibatalkan" && (
                      <form
                        action={async (formData: FormData) => {
                          "use server";
                          await completeAuditAction({
                            auditId: String(formData.get("auditId") ?? item.id),
                          });
                        }}
                        className="flex justify-end border-t border-slate-100 pt-4"
                      >
                        <input
                          type="hidden"
                          name="auditId"
                          value={item.id}
                        />

                        <Button type="submit" variant="outline">
                          Selesaikan Pemeriksaan
                        </Button>
                      </form>
                    )}

                  <div className="border-t border-slate-100 pt-5">
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <FileWarning size={16} />
                      Temuan Audit
                    </h4>

                    {itemFindings.length > 0 && (
                      <div className="mb-4 space-y-2">
                        {itemFindings.map((finding) => (
                          <div
                            key={finding.id}
                            className="rounded-sm border border-slate-200 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-800">
                                {finding.kode} · {finding.kategori}
                              </p>

                              <span
                                className={`rounded-sm px-2 py-1 text-xs font-medium ${statusClass(finding.status)}`}
                              >
                                {statusLabel(finding.status)}
                              </span>
                            </div>

                            <p className="mt-2 text-sm text-slate-600">
                              {finding.deskripsi}
                            </p>

                            <p className="mt-2 text-xs text-slate-500">
                              Tenggat: {formatDate(finding.tenggat)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.status !== "selesai" &&
                      item.status !== "dibatalkan" && (
                        <form
                          action={async (formData: FormData) => {
                            "use server";
                            const kategori = String(formData.get("kategori") ?? "minor");
                            const auditItemId = String(formData.get("auditItemId") ?? "");
                            await createTemuanAction({
                              auditId: String(formData.get("auditId") ?? item.id),
                              auditItemId: auditItemId || undefined,
                              kategori: kategori as "mayor" | "minor" | "observasi",
                              deskripsi: String(formData.get("deskripsi") ?? ""),
                              akibat: String(formData.get("akibat") ?? ""),
                              rekomendasi: String(formData.get("rekomendasi") ?? ""),
                            });
                          }}
                          className="grid gap-3 rounded-sm bg-slate-50 p-4"
                        >
                          <input
                            type="hidden"
                            name="auditId"
                            value={item.id}
                          />

                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="space-y-1">
                              <Label>Item checklist terkait</Label>
                              <select
                                name="auditItemId"
                                defaultValue=""
                                className="h-10 w-full rounded-sm border border-slate-200 bg-white px-3 text-sm"
                              >
                                <option value="">Tanpa item spesifik</option>
                                {items.map((checklist) => (
                                  <option
                                    key={checklist.id}
                                    value={checklist.id}
                                  >
                                    {checklist.pertanyaan}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="space-y-1">
                              <Label>Kategori temuan</Label>
                              <select
                                name="kategori"
                                defaultValue="minor"
                                className="h-10 w-full rounded-sm border border-slate-200 bg-white px-3 text-sm"
                              >
                                <option value="mayor">Mayor</option>
                                <option value="minor">Minor</option>
                                <option value="observasi">Observasi</option>
                              </select>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label>Deskripsi temuan</Label>
                            <textarea
                              name="deskripsi"
                              required
                              minLength={10}
                              rows={3}
                              placeholder="Jelaskan ketidaksesuaian yang ditemukan..."
                              className="w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                            />
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="space-y-1">
                              <Label>Akibat</Label>
                              <textarea
                                name="akibat"
                                rows={2}
                                className="w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                                placeholder="Dampak dari temuan..."
                              />
                            </div>

                            <div className="space-y-1">
                              <Label>Rekomendasi</Label>
                              <textarea
                                name="rekomendasi"
                                rows={2}
                                className="w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                                placeholder="Saran tindakan perbaikan..."
                              />
                            </div>
                          </div>

                          <div className="flex justify-end">
                            <Button type="submit" size="sm">
                              Buat Temuan
                            </Button>
                          </div>
                        </form>
                      )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      <section id='temuan' className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Verifikasi Tindakan Korektif
          </h2>
          <p className="text-sm text-slate-500">
            Tindakan yang diajukan dosen dan menunggu pemeriksaan auditor.
          </p>
        </div>

        {pendingActions.length === 0 ? (
          <div className="rounded-sm border border-dashed border-slate-300 bg-white p-8 text-center">
            <CheckCircle2 className="mx-auto text-slate-400" size={28} />
            <p className="mt-3 text-sm font-medium text-slate-800">
              Tidak ada tindakan yang menunggu verifikasi
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Tindakan korektif yang diajukan dosen akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingActions.map((action) => (
              <article
                key={action.id}
                className="rounded-sm border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {action.kodeTemuan}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900">
                      {action.deskripsiTemuan}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Penanggung jawab: {action.namaPenanggungJawab}
                    </p>
                  </div>

                  <span className="h-fit rounded-sm bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                    {statusLabel(action.status)}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Akar masalah</p>
                    <p className="mt-1 text-slate-700">
                      {action.akarMasalah}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Koreksi</p>
                    <p className="mt-1 text-slate-700">
                      {action.koreksi || "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Tindakan pencegahan
                    </p>
                    <p className="mt-1 text-slate-700">
                      {action.tindakanPencegahan || "-"}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  Batas waktu: {formatDate(action.batasWaktu)}
                </p>

                <form
                  action={verifyTindakanAction}
                  className="mt-5 grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-[1fr_2fr_auto]"
                >
                  <input
                    type="hidden"
                    name="tindakanId"
                    value={action.id}
                  />

                  <div className="space-y-1">
                    <Label>Hasil verifikasi</Label>
                    <select
                      name="hasil"
                      defaultValue="efektif"
                      className="h-10 w-full rounded-sm border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="efektif">Efektif</option>
                      <option value="belum_efektif">
                        Belum efektif
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label>Catatan verifikasi</Label>
                    <Input
                      name="catatan"
                      required
                      minLength={5}
                      placeholder="Jelaskan hasil pemeriksaan bukti perbaikan..."
                    />
                  </div>

                  <div className="flex items-end">
                    <Button type="submit" size="sm">
                      Simpan Verifikasi
                    </Button>
                  </div>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
