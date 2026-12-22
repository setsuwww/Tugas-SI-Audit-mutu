"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Star,
} from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  listAudits,
  listEvaluasi,
  listKelas,
  listLogs,
  listPeriodeAudit,
  listProdi,
  listTemuan,
  listTindakan,
  listVerifikasi,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  STATUS_AUDIT_LABELS,
  type AuditDoc,
  type EvaluasiMahasiswaDoc,
  type KelasDoc,
  type LogAktivitasDoc,
  type PeriodeAuditDoc,
  type ProdiDoc,
  type TemuanDoc,
  type TindakanKorektifDoc,
  type VerifikasiDoc,
} from "@/lib/sipmi-types";

export default function PimpinanDashboardPage() {
  const [periodeList, setPeriodeList] = useState<PeriodeAuditDoc[]>([]);
  const [prodiList, setProdiList] = useState<ProdiDoc[]>([]);
  const [kelasList, setKelasList] = useState<KelasDoc[]>([]);
  const [audits, setAudits] = useState<AuditDoc[]>([]);
  const [temuanList, setTemuanList] = useState<TemuanDoc[]>([]);
  const [tindakanList, setTindakanList] = useState<TindakanKorektifDoc[]>([]);
  const [verifikasiList, setVerifikasiList] = useState<VerifikasiDoc[]>([]);
  const [evaluasiList, setEvaluasiList] = useState<EvaluasiMahasiswaDoc[]>([]);
  const [logs, setLogs] = useState<LogAktivitasDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterPeriode, setFilterPeriode] = useState<string>("semua");
  const [filterProdi, setFilterProdi] = useState<string>("semua");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pa, pr, k, a, t, tk, ver, ev, lg] = await Promise.all([
        listPeriodeAudit(),
        listProdi(),
        listKelas([]),
        listAudits([]),
        listTemuan([]),
        listTindakan([]),
        listVerifikasi([]),
        listEvaluasi([]),
        listLogs(),
      ]);
      setPeriodeList(pa);
      setProdiList(pr);
      setKelasList(k);
      setAudits(a);
      setTemuanList(t);
      setTindakanList(tk);
      setVerifikasiList(ver);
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

  const filteredAudits = useMemo(() => {
    return audits.filter((a) => {
      if (filterPeriode !== "semua" && a.periodeAuditId !== filterPeriode) {
        return false;
      }
      if (filterProdi !== "semua" && a.prodiNama !== filterProdi) {
        return false;
      }
      return true;
    });
  }, [audits, filterPeriode, filterProdi]);

  const auditIdSet = useMemo(
    () => new Set(filteredAudits.map((a) => a.id)),
    [filteredAudits],
  );
  const kelasIdSet = useMemo(
    () => new Set(filteredAudits.map((a) => a.kelasId)),
    [filteredAudits],
  );

  const scopedTemuan = useMemo(
    () =>
      filterPeriode === "semua" && filterProdi === "semua"
        ? temuanList
        : temuanList.filter((t) => auditIdSet.has(t.auditId)),
    [temuanList, auditIdSet, filterPeriode, filterProdi],
  );

  const scopedTindakan = useMemo(
    () =>
      filterPeriode === "semua" && filterProdi === "semua"
        ? tindakanList
        : tindakanList.filter((tk) => kelasIdSet.has(tk.kelasId)),
    [tindakanList, kelasIdSet, filterPeriode, filterProdi],
  );

  const scopedVerifikasi = useMemo(
    () =>
      filterPeriode === "semua" && filterProdi === "semua"
        ? verifikasiList
        : verifikasiList.filter((v) => kelasIdSet.has(v.kelasId)),
    [verifikasiList, kelasIdSet, filterPeriode, filterProdi],
  );

  const scopedEvaluasi = useMemo(
    () =>
      filterPeriode === "semua" && filterProdi === "semua"
        ? evaluasiList
        : evaluasiList.filter((e) => kelasIdSet.has(e.kelasId)),
    [evaluasiList, kelasIdSet, filterPeriode, filterProdi],
  );

  const scoredAudits = filteredAudits.filter((a) => typeof a.skor === "number");
  const avgAuditScore =
    scoredAudits.length > 0
      ? (
          scoredAudits.reduce((sum, a) => sum + (a.skor ?? 0), 0) /
          scoredAudits.length
        ).toFixed(1)
      : "—";
  const auditSelesai = filteredAudits.filter((a) => a.status === "selesai").length;
  const auditBerjalan = filteredAudits.filter(
    (a) => a.status === "berjalan" || a.status === "dijadwalkan",
  ).length;

  const mayorCount = scopedTemuan.filter((t) => t.kategori === "mayor").length;
  const minorCount = scopedTemuan.filter((t) => t.kategori === "minor").length;
  const obsCount = scopedTemuan.filter((t) => t.kategori === "observasi").length;
  const closedTemuan = scopedTemuan.filter((t) => t.status === "ditutup").length;
  const openTemuan = scopedTemuan.length - closedTemuan;
  const pctPenyelesaian =
    scopedTemuan.length > 0
      ? Math.round((closedTemuan / scopedTemuan.length) * 100)
      : 0;

  const efektifCount = scopedVerifikasi.filter((v) => v.hasil === "efektif").length;
  const belumEfektifCount = scopedVerifikasi.length - efektifCount;

  const avgEvaluasi =
    scopedEvaluasi.length > 0
      ? (
          scopedEvaluasi.reduce((sum, e) => sum + e.skorRata, 0) /
          scopedEvaluasi.length
        ).toFixed(1)
      : "—";

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Dashboard / Ringkasan Pengawas &amp; Pimpinan
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Laporan Mutu Pembelajaran
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Pantauan menyeluruh capaian audit mutu internal, distribusi temuan,
            efektivitas verifikasi, serta rata-rata evaluasi mahasiswa (akses
            baca saja).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            aria-label="Filter Periode Audit"
            className="w-full sm:w-60"
            selectedKey={filterPeriode}
            onSelectionChange={(key) => {
              if (key == null) return;
              setFilterPeriode(String(key));
            }}
          >
            <SelectTrigger
              size="sm"
              className="rounded-sm border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem id="semua">
                Semua Periode Audit ({periodeList.length})
              </SelectItem>
              {periodeList.map((p) => (
                <SelectItem key={p.id} id={p.id}>
                  {p.nama}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            aria-label="Filter Program Studi"
            className="w-full sm:w-48"
            selectedKey={filterProdi}
            onSelectionChange={(key) => {
              if (key == null) return;
              setFilterProdi(String(key));
            }}
          >
            <SelectTrigger
              size="sm"
              className="rounded-sm border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem id="semua">Semua Prodi</SelectItem>
              {prodiList.map((p) => (
                <SelectItem key={p.id} id={p.nama}>
                  {p.nama}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total Kelas Diaudit",
            value: String(filteredAudits.length),
            desc: `${auditSelesai} selesai · ${auditBerjalan} berjalan (${kelasList.length} kelas aktif)`,
            icon: BookOpen,
          },
          {
            label: "Rata-rata Skor Audit",
            value: avgAuditScore,
            desc: `${scoredAudits.length} kelas sudah dinilai`,
            icon: ClipboardCheck,
          },
          {
            label: "Penyelesaian Tindak Lanjut",
            value: scopedTemuan.length > 0 ? `${pctPenyelesaian}%` : "—",
            desc: `${closedTemuan} ditutup / ${openTemuan} terbuka (${scopedTindakan.length} rencana)`,
            icon: AlertTriangle,
          },
          {
            label: "Rata-rata Evaluasi Mahasiswa",
            value: avgEvaluasi === "—" ? "—" : `${avgEvaluasi} / 5`,
            desc: `${scopedEvaluasi.length} respon terkumpul`,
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

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-sm border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Distribusi Temuan Audit
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-sm border border-red-200 bg-red-50 p-3">
              <p className="text-xs font-medium text-red-700">Mayor</p>
              <p className="mt-1 text-xl font-semibold text-red-900">
                {loading ? "…" : mayorCount}
              </p>
            </div>
            <div className="rounded-sm border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-medium text-amber-700">Minor</p>
              <p className="mt-1 text-xl font-semibold text-amber-900">
                {loading ? "…" : minorCount}
              </p>
            </div>
            <div className="rounded-sm border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-600">Observasi</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">
                {loading ? "…" : obsCount}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-sm border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck size={16} className="text-slate-600" />
            Hasil Verifikasi Tindakan Korektif
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-sm border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-xs font-medium text-emerald-700">Efektif</p>
              <p className="mt-1 text-xl font-semibold text-emerald-900">
                {loading ? "…" : efektifCount}
              </p>
            </div>
            <div className="rounded-sm border border-red-200 bg-red-50 p-3">
              <p className="text-xs font-medium text-red-700">Belum Efektif</p>
              <p className="mt-1 text-xl font-semibold text-red-900">
                {loading ? "…" : belumEfektifCount}
              </p>
            </div>
          </div>
        </div>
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
                <th className="px-5 py-3">Auditor</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-6 text-center text-sm text-slate-500"
                  >
                    Memuat ringkasan audit…
                  </td>
                </tr>
              ) : filteredAudits.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-6 text-center text-sm text-slate-500"
                  >
                    Belum ada data audit untuk filter ini.
                  </td>
                </tr>
              ) : (
                filteredAudits.map((a) => (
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
                    <td className="px-5 py-3.5 text-slate-600">
                      {a.auditorNama ?? "—"}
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
