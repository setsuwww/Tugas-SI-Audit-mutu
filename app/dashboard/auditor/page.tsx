"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileWarning,
  ShieldCheck,
} from "lucide-react";

import { AuditorPageShell } from "@/components/auditor/auditor-page-shell";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  listAudits,
  listTemuan,
  listTindakan,
  where,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  STATUS_AUDIT_LABELS,
  STATUS_TEMUAN_LABELS,
  STATUS_TINDAKAN_LABELS,
  type AuditDoc,
  type TemuanDoc,
  type TindakanKorektifDoc,
} from "@/lib/sipmi-types";

function statusClass(status: string) {
  if (["selesai", "ditutup", "disetujui"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["menunggu_review", "menunggu_verifikasi", "diajukan"].includes(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (["dibatalkan", "ditolak", "mayor"].includes(status)) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export default function AuditorDashboardPage() {
  const { user, profile } = useFirebase();
  const [audits, setAudits] = useState<AuditDoc[]>([]);
  const [findings, setFindings] = useState<TemuanDoc[]>([]);
  const [tindakanList, setTindakanList] = useState<TindakanKorektifDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    setError(null);
    try {
      const scope =
        profile.role === "admin" ? [] : [where("auditorId", "==", user.uid)];
      const [a, t, tk] = await Promise.all([
        listAudits(scope),
        listTemuan(scope),
        listTindakan(scope),
      ]);
      setAudits(a);
      setFindings(t);
      setTindakanList(tk);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data auditor.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const completedAudits = audits.filter((a) => a.status === "selesai").length;
  const runningAudits = audits.filter(
    (a) => a.status === "berjalan" || a.status === "dijadwalkan",
  ).length;
  const openFindings = findings.filter((f) => f.status !== "ditutup").length;
  const waitingActions = tindakanList.filter(
    (tk) => tk.status === "diajukan" || tk.status === "selesai",
  );

  return (
    <AuditorPageShell>
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Panel Auditor / Dashboard
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard Auditor
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Selamat datang, {profile?.name ?? "Auditor"}. Berikut ringkasan tugas
            audit, temuan, dan verifikasi tindakan korektif Anda.
          </p>
        </div>
        <Link
          href="/dashboard/auditor/audit"
          className="inline-flex w-fit items-center gap-1.5 rounded-sm border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          Mulai / Lanjutkan Audit
          <ArrowUpRight size={14} />
        </Link>
      </section>

      {error && (
        <div className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Penugasan",
            value: audits.length,
            sub: `${runningAudits} berjalan / dijadwalkan`,
            icon: ClipboardCheck,
          },
          {
            label: "Audit Berjalan",
            value: runningAudits,
            sub: "Siap dinilai / diselesaikan",
            icon: Clock3,
          },
          {
            label: "Audit Selesai",
            value: completedAudits,
            sub: `${audits.filter((a) => typeof a.skor === "number").length} memiliki skor`,
            icon: CheckCircle2,
          },
          {
            label: "Temuan Belum Ditutup",
            value: openFindings,
            sub: `${waitingActions.length} tindakan menunggu aksi`,
            icon: FileWarning,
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

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-sm border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck size={17} className="text-slate-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Penugasan Audit Terbaru
              </h2>
            </div>
            <Link
              href="/dashboard/auditor/audit"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Kelola semua
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Memuat penugasan audit…
              </p>
            ) : audits.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Belum ada penugasan audit dari Administrator.
              </p>
            ) : (
              audits.slice(0, 6).map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center sm:px-5"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {a.kodeMK ?? a.kelasId} · {a.periodeAuditNama}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {a.namaMK ?? "Kelas"} — {a.namaKelas ?? "-"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Dosen: {a.dosenNama ?? "—"} · Jadwal:{" "}
                      {formatTanggalId(a.tanggalAudit)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-slate-900">
                      {typeof a.skor === "number" ? `${a.skor}` : "—"}
                    </span>
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${statusClass(
                        a.status,
                      )}`}
                    >
                      {STATUS_AUDIT_LABELS[a.status]}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-sm border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={17} className="text-slate-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Antrean Review &amp; Verifikasi
              </h2>
            </div>
            <Link
              href="/dashboard/auditor/verifikasi"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Buka verifikasi
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Memuat antrean tindakan…
              </p>
            ) : waitingActions.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Tidak ada tindakan korektif yang menunggu persetujuan atau
                verifikasi.
              </p>
            ) : (
              waitingActions.slice(0, 6).map((tk) => (
                <div key={tk.id} className="p-4 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {tk.temuanKode ?? tk.temuanId}
                    </span>
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${statusClass(
                        tk.status,
                      )}`}
                    >
                      {STATUS_TINDAKAN_LABELS[tk.status]}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-700">
                    {tk.koreksi}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Penanggung jawab: {tk.penanggungJawabNama ?? "Dosen"} ·
                    Target: {formatTanggalId(tk.batasWaktu)}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {findings.length > 0 && (
        <section className="rounded-sm border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Temuan Terbaru
            </h2>
            <Link
              href="/dashboard/auditor/temuan"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Lihat semua temuan
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {findings.slice(0, 5).map((f) => (
              <div
                key={f.id}
                className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center sm:px-5"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-slate-800">
                    {f.kode} · {f.kategori.toUpperCase()}
                  </p>
                  <p className="mt-1 text-sm text-slate-700">{f.deskripsi}</p>
                </div>
                <span
                  className={`w-fit rounded-sm border px-2 py-0.5 text-[11px] font-medium ${statusClass(
                    f.status,
                  )}`}
                >
                  {STATUS_TEMUAN_LABELS[f.status]}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
    </AuditorPageShell>
  );
}
