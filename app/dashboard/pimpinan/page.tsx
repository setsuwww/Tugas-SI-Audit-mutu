"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Star,
} from "lucide-react";

import {
  listAudits,
  listEvaluasi,
  listKelas,
  listLogs,
  listTemuan,
  listTindakan,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  STATUS_AUDIT_LABELS,
  type AuditDoc,
  type EvaluasiMahasiswaDoc,
  type KelasDoc,
  type LogAktivitasDoc,
  type TemuanDoc,
  type TindakanKorektifDoc,
} from "@/lib/sipmi-types";

export default function PimpinanDashboardPage() {
  const [kelasList, setKelasList] = useState<KelasDoc[]>([]);
  const [audits, setAudits] = useState<AuditDoc[]>([]);
  const [temuanList, setTemuanList] = useState<TemuanDoc[]>([]);
  const [tindakanList, setTindakanList] = useState<TindakanKorektifDoc[]>([]);
  const [evaluasiList, setEvaluasiList] = useState<EvaluasiMahasiswaDoc[]>([]);
  const [logs, setLogs] = useState<LogAktivitasDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [k, a, t, tk, ev, lg] = await Promise.all([
        listKelas([]),
        listAudits([]),
        listTemuan([]),
        listTindakan([]),
        listEvaluasi([]),
        listLogs(),
      ]);
      setKelasList(k);
      setAudits(a);
      setTemuanList(t);
      setTindakanList(tk);
      setEvaluasiList(ev);
      setLogs(
        lg.sort((x, y) =>
          (y.createdAt ?? "").localeCompare(x.createdAt ?? ""),
        ),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat laporan eksekutif.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const scoredAudits = audits.filter((a) => typeof a.skor === "number");
  const avgAuditScore =
    scoredAudits.length > 0
      ? (
          scoredAudits.reduce((sum, a) => sum + (a.skor ?? 0), 0) /
          scoredAudits.length
        ).toFixed(1)
      : "—";
  const openTemuan = temuanList.filter((t) => t.status !== "ditutup").length;
  const closedTemuan = temuanList.filter((t) => t.status === "ditutup").length;
  const avgEvaluasi =
    evaluasiList.length > 0
      ? (
          evaluasiList.reduce((sum, e) => sum + e.skorRata, 0) /
          evaluasiList.length
        ).toFixed(1)
      : "—";

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-medium text-slate-500">
          Dashboard / Ringkasan Eksekutif
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Laporan Mutu Pembelajaran
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          Pantauan menyeluruh capaian audit mutu internal, status temuan dan
          tindakan korektif, serta rata-rata evaluasi mahasiswa secara langsung
          dari Cloud Firestore.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total Kelas Diaudit",
            value: String(audits.length),
            desc: `${kelasList.length} kelas aktif`,
            icon: BookOpen,
          },
          {
            label: "Rata-rata Skor Audit",
            value: avgAuditScore,
            desc: `${scoredAudits.length} kelas sudah dinilai`,
            icon: ClipboardCheck,
          },
          {
            label: "Temuan Aktif / Ditutup",
            value: `${openTemuan} / ${closedTemuan}`,
            desc: `${tindakanList.length} rencana tindakan korektif`,
            icon: AlertTriangle,
          },
          {
            label: "Rata-rata Evaluasi Mahasiswa",
            value: avgEvaluasi === "—" ? "—" : `${avgEvaluasi} / 5`,
            desc: `${evaluasiList.length} respon terkumpul`,
            icon: Star,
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
              <p className="mt-4 text-2xl font-semibold text-slate-900">
                {loading ? "…" : card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{card.desc}</p>
            </div>
          );
        })}
      </section>

      <section className="rounded-sm border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Ringkasan Audit per Kelas
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Mata Kuliah</th>
                <th className="px-5 py-3">Prodi</th>
                <th className="px-5 py-3">Dosen</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-6 text-center text-sm text-slate-500"
                  >
                    Memuat ringkasan audit…
                  </td>
                </tr>
              ) : audits.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-6 text-center text-sm text-slate-500"
                  >
                    Belum ada data audit.
                  </td>
                </tr>
              ) : (
                audits.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {a.kodeMK ? `${a.kodeMK} — ` : ""}
                      {a.namaMK ?? a.kelasId}{" "}
                      {a.namaKelas ? `(${a.namaKelas})` : ""}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {a.prodiNama ?? "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {a.dosenNama ?? "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 rounded-sm border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                        <CheckCircle2 size={12} />
                        {STATUS_AUDIT_LABELS[a.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {typeof a.skor === "number" ? a.skor : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {logs.length > 0 && (
        <section className="rounded-sm border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
            <Activity size={16} className="text-slate-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Log Aktivitas Terbaru
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {logs.slice(0, 10).map((lg) => (
              <div
                key={lg.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-slate-800">
                    {lg.aksi}
                  </span>{" "}
                  <span className="text-slate-600">
                    {lg.detail ?? `${lg.entitas}/${lg.entitasId ?? ""}`}
                  </span>
                </div>
                <span className="text-slate-400">
                  {formatTanggalId(lg.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
