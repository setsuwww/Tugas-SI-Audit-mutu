"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  FileWarning,
  GraduationCap,
  Lock,
  Wrench,
} from "lucide-react";

import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  listAudits,
  listBukti,
  listKelas,
  listTemuan,
  listTindakan,
  where,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  KATEGORI_TEMUAN_LABELS,
  STATUS_AUDIT_LABELS,
  STATUS_TEMUAN_LABELS,
  STATUS_TINDAKAN_LABELS,
  type AuditDoc,
  type BuktiDoc,
  type KelasDoc,
  type TemuanDoc,
  type TindakanKorektifDoc,
} from "@/lib/sipmi-types";

function badgeClass(status: string) {
  if (["selesai", "ditutup", "disetujui"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["menunggu_verifikasi", "menunggu_review", "diajukan"].includes(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (["mayor", "terbuka", "ditolak"].includes(status)) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export default function DosenDashboardPage() {
  const { user, profile, privateInfo } = useFirebase();
  const [kelasList, setKelasList] = useState<KelasDoc[]>([]);
  const [audits, setAudits] = useState<AuditDoc[]>([]);
  const [buktiList, setBuktiList] = useState<BuktiDoc[]>([]);
  const [temuanList, setTemuanList] = useState<TemuanDoc[]>([]);
  const [tindakanList, setTindakanList] = useState<TindakanKorektifDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    setError(null);
    try {
      const isAdmin = profile.role === "admin";
      const [k, a, b, t, tk] = await Promise.all([
        listKelas(isAdmin ? [] : [where("dosenId", "==", user.uid)]),
        listAudits(isAdmin ? [] : [where("dosenId", "==", user.uid)]),
        listBukti(isAdmin ? [] : [where("ownerId", "==", user.uid)]),
        listTemuan(isAdmin ? [] : [where("dosenId", "==", user.uid)]),
        listTindakan(
          isAdmin ? [] : [where("penanggungJawabId", "==", user.uid)],
        ),
      ]);
      setKelasList(k);
      setAudits(a);
      setBuktiList(b);
      setTemuanList(t);
      setTindakanList(tk);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data dosen.");
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const scoredAudits = audits.filter((a) => typeof a.skor === "number");
  const avgSkor =
    scoredAudits.length > 0
      ? (
          scoredAudits.reduce((sum, a) => sum + (a.skor ?? 0), 0) /
          scoredAudits.length
        ).toFixed(1)
      : "—";
  const auditSelesai = audits.filter((a) => a.status === "selesai").length;
  const buktiPembelajaran = buktiList.filter(
    (b) => b.kategoriBukti === "pembelajaran",
  ).length;
  const buktiPerbaikan = buktiList.filter(
    (b) => b.kategoriBukti === "perbaikan",
  ).length;
  const temuanTerbuka = temuanList.filter((t) => t.status !== "ditutup");
  const temuanDitutup = temuanList.filter((t) => t.status === "ditutup").length;
  const menungguVerifikasi = tindakanList.filter(
    (tk) => tk.status === "selesai",
  ).length;

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Dashboard / Ringkasan Dosen
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Selamat datang, {profile?.name ?? "Dosen"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Kelola bukti pembelajaran kelas yang Anda ampu, pantau hasil audit
            mutu, dan tindak lanjuti setiap temuan auditor secara terdokumentasi.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-sm border border-slate-200 bg-white px-3 py-2">
          <GraduationCap size={16} className="text-slate-600" />
          <span className="text-xs font-medium text-slate-700">
            {privateInfo?.nidnNim
              ? `NIDN ${privateInfo.nidnNim}`
              : "Dosen Pengampu"}
          </span>
        </div>
      </section>

      {error && (
        <div className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Kelas Diampu",
            value: kelasList.length,
            sub: `${auditSelesai}/${audits.length} audit selesai`,
            icon: BookOpen,
          },
          {
            label: "Bukti Pembelajaran",
            value: buktiPembelajaran,
            sub: `${buktiPerbaikan} bukti perbaikan terunggah`,
            icon: FileCheck2,
          },
          {
            label: "Temuan Terbuka",
            value: temuanTerbuka.length,
            sub: `${temuanDitutup} ditutup dari ${temuanList.length} temuan`,
            icon: FileWarning,
          },
          {
            label: "Rata-Rata Skor Audit",
            value: avgSkor,
            sub: `${menungguVerifikasi} tindakan menunggu verifikasi`,
            icon: ClipboardCheck,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-sm border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">
                  {card.label}
                </p>
                <div className="flex size-9 items-center justify-center rounded-sm bg-slate-100 text-slate-600">
                  <Icon size={18} />
                </div>
              </div>
              <p className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
                {loading ? "…" : card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
            </div>
          );
        })}
      </section>

      <section className="flex items-start gap-3 rounded-sm border border-slate-200 bg-white p-4">
        <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-sm bg-slate-100 text-slate-700">
          <Lock size={15} />
        </div>
        <div className="text-sm leading-6 text-slate-600">
          <span className="font-semibold text-slate-900">
            Batasan Hak Akses Dosen:
          </span>{" "}
          Anda dapat mengunggah tautan bukti pembelajaran, melihat hasil audit,
          menyusun &amp; melaksanakan tindakan korektif, serta mengunggah bukti
          perbaikan pada kelas yang Anda ampu. Penilaian checklist dan
          verifikasi penutupan temuan sepenuhnya menjadi kewenangan{" "}
          <span className="font-medium text-slate-800">Auditor</span>.
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Kelas yang Diampu
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Status audit dan kelengkapan bukti pembelajaran per kelas.
            </p>
          </div>
          <Link
            href="/dashboard/dosen/kelas"
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-slate-900"
          >
            Kelola Kelas &amp; Bukti
            <ArrowUpRight size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="rounded-sm border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Memuat kelas…
          </div>
        ) : kelasList.length === 0 ? (
          <div className="rounded-sm border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada kelas yang ditugaskan kepada akun Anda.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {kelasList.map((k) => {
              const a = audits.find((it) => it.kelasId === k.id);
              const bCount = buktiList.filter((b) => b.kelasId === k.id).length;
              const tCount = temuanTerbuka.filter(
                (t) => t.kelasId === k.id,
              ).length;
              return (
                <div
                  key={k.id}
                  className="flex flex-col justify-between rounded-sm border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {k.kodeMK} · Kelas {k.namaKelas}
                      </p>
                      {a && (
                        <span
                          className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                            a.status,
                          )}`}
                        >
                          {STATUS_AUDIT_LABELS[a.status]}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-slate-900">
                      {k.namaMK}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {k.jadwal ?? "Jadwal belum diatur"} · {k.sks} SKS
                    </p>
                  </div>
                  <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
                    <div>
                      <p className="text-xs text-slate-500">Bukti</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {bCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Skor</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {typeof a?.skor === "number" ? a.skor : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Temuan</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {tCount}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-sm border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <FileWarning size={17} className="text-slate-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Temuan Perlu Tindak Lanjut
              </h2>
            </div>
            <Link
              href="/dashboard/dosen/temuan"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Lihat semua
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {temuanTerbuka.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Tidak ada temuan terbuka saat ini.
              </p>
            ) : (
              temuanTerbuka.slice(0, 5).map((t) => {
                const tk = tindakanList.find((x) => x.temuanId === t.id);
                return (
                  <div key={t.id} className="p-4 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-800">
                          {t.kode}
                        </span>
                        <span
                          className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                            t.kategori,
                          )}`}
                        >
                          {KATEGORI_TEMUAN_LABELS[t.kategori]}
                        </span>
                        <span
                          className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                            t.status,
                          )}`}
                        >
                          {STATUS_TEMUAN_LABELS[t.status]}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        Tenggat: {formatTanggalId(t.tenggat)}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-700">
                      {t.deskripsi}
                    </p>
                    <div className="mt-3 flex justify-end">
                      <Link
                        href={`/dashboard/dosen/tindakan-korektif?temuanId=${encodeURIComponent(t.id)}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:underline"
                      >
                        {tk ? "Kelola Tindakan" : "Buat Rencana"}
                        <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="rounded-sm border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <Wrench size={17} className="text-slate-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Status Tindakan Korektif Terbaru
              </h2>
            </div>
            <Link
              href="/dashboard/dosen/tindakan-korektif"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Lihat riwayat
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {tindakanList.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Belum ada rencana tindakan korektif.
              </p>
            ) : (
              tindakanList.slice(0, 5).map((tk) => (
                <div key={tk.id} className="p-4 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {tk.temuanKode ?? tk.temuanId}
                    </span>
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                        tk.status,
                      )}`}
                    >
                      {STATUS_TINDAKAN_LABELS[tk.status]}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-700">
                    {tk.koreksi}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Target: {formatTanggalId(tk.batasWaktu)}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
