"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  FileWarning,
  Search,
} from "lucide-react";

import type { DosenTemuanDetail } from "@/lib/dosen-queries";
import {
  KATEGORI_TEMUAN_LABELS,
  STATUS_TEMUAN_LABELS,
  STATUS_TINDAKAN_LABELS,
  formatTanggalIndo,
  getStatusBadgeClass,
  isOverdue,
} from "@/lib/dosen-shared";
import { Input } from "@/components/ui/input";

type Props = {
  temuanList: DosenTemuanDetail[];
};

export function TemuanList({ temuanList }: Props) {
  const [query, setQuery] = useState("");
  const [kategoriFilter, setKategoriFilter] = useState("semua");
  const [statusFilter, setStatusFilter] = useState("semua");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return temuanList.filter((t) => {
      if (kategoriFilter !== "semua" && t.kategori !== kategoriFilter) {
        return false;
      }
      if (statusFilter !== "semua" && t.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.kode.toLowerCase().includes(q) ||
        t.deskripsi.toLowerCase().includes(q) ||
        t.kelas.namaMK.toLowerCase().includes(q) ||
        t.kelas.kodeMK.toLowerCase().includes(q)
      );
    });
  }, [temuanList, query, kategoriFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-slate-500">
          Dosen / Temuan Auditor
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Temuan Auditor pada Kelas Anda
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Daftar seluruh ketidaksesuaian dan observasi yang dicatat auditor
          beserta akibat, rekomendasi, dan tenggat tindak lanjutnya.
        </p>
      </div>

      <div className="grid gap-3 rounded-sm border border-slate-200 bg-white p-4 md:grid-cols-[1fr_180px_200px]">
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode temuan, deskripsi, atau mata kuliah..."
            className="pl-9"
          />
        </div>

        <select
          value={kategoriFilter}
          onChange={(e) => setKategoriFilter(e.target.value)}
          aria-label="Filter kategori temuan"
          className="h-10 rounded-none border border-transparent border-b-input bg-muted px-2.5 text-sm outline-none focus:border-b-ring"
        >
          <option value="semua">Semua Kategori</option>
          <option value="mayor">Mayor</option>
          <option value="minor">Minor</option>
          <option value="observasi">Observasi</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter status temuan"
          className="h-10 rounded-none border border-transparent border-b-input bg-muted px-2.5 text-sm outline-none focus:border-b-ring"
        >
          <option value="semua">Semua Status</option>
          <option value="terbuka">Terbuka</option>
          <option value="menunggu_tindakan">Menunggu Tindakan</option>
          <option value="dalam_perbaikan">Dalam Perbaikan</option>
          <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
          <option value="ditutup">Ditutup</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileWarning className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Tidak ada temuan yang sesuai filter
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Coba ubah filter kategori atau status temuan.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((t) => {
            const overdue = isOverdue(t.tenggat, t.status === "ditutup");
            return (
              <article
                key={t.id}
                className="rounded-sm border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {t.kode}
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                          t.kategori,
                        )}`}
                      >
                        {KATEGORI_TEMUAN_LABELS[t.kategori]}
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                          t.status,
                        )}`}
                      >
                        {STATUS_TEMUAN_LABELS[t.status]}
                      </span>
                      {t.kodeInstrumen && (
                        <span className="rounded-sm bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                          {t.kodeInstrumen}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-900">
                      {t.kelas.kodeMK} — {t.kelas.namaMK} (Kelas{" "}
                      {t.kelas.namaKelas})
                    </p>
                    <p className="text-xs text-slate-500">
                      Dicatat oleh {t.dibuatOlehNama} ·{" "}
                      {formatTanggalIndo(t.createdAt)} ·{" "}
                      {t.audit.periodeAuditNama}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium ${
                        overdue
                          ? "border-red-200 bg-red-50 text-red-700"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      {overdue ? (
                        <AlertTriangle size={13} />
                      ) : (
                        <CalendarClock size={13} />
                      )}
                      Tenggat: {formatTanggalIndo(t.tenggat)}
                    </div>

                    <Link
                      href={
                        t.tindakanTerbaru
                          ? `/dashboard/dosen/tindakan-korektif?tindakanId=${t.tindakanTerbaru.id}`
                          : `/dashboard/dosen/tindakan-korektif?temuanId=${t.id}`
                      }
                      className="inline-flex h-9 items-center gap-1.5 bg-slate-900 px-3.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-slate-800"
                    >
                      {t.tindakanTerbaru
                        ? "Lihat Tindakan"
                        : "Buat Rencana Perbaikan"}
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>
                </div>

                <div className="mt-4 space-y-3 text-sm">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Deskripsi Temuan
                    </p>
                    <p className="mt-1 leading-6 text-slate-800">
                      {t.deskripsi}
                    </p>
                  </div>

                  {t.pertanyaanInstrumen && (
                    <div className="rounded-sm bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">
                        Acuan Instrumen:
                      </span>{" "}
                      {t.pertanyaanInstrumen}
                    </div>
                  )}

                  <div className="grid gap-4 pt-1 md:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Akibat / Dampak
                      </p>
                      <p className="mt-1 leading-6 text-slate-600">
                        {t.akibat || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Rekomendasi Auditor
                      </p>
                      <p className="mt-1 leading-6 text-slate-600">
                        {t.rekomendasi || "—"}
                      </p>
                    </div>
                  </div>
                </div>

                {t.tindakanTerbaru && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>Tindakan korektif saat ini:</span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                          t.tindakanTerbaru.status,
                        )}`}
                      >
                        {STATUS_TINDAKAN_LABELS[t.tindakanTerbaru.status]}
                      </span>
                    </div>
                    <span>
                      Target penyelesaian:{" "}
                      {formatTanggalIndo(t.tindakanTerbaru.batasWaktu)}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
