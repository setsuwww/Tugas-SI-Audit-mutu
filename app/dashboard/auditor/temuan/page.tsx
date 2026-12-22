"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { FileWarning } from "lucide-react";

import { AuditorPageShell } from "@/components/auditor/auditor-page-shell";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listTemuan, where } from "@/lib/firestore-service";
import {
  formatTanggalId,
  KATEGORI_TEMUAN_LABELS,
  STATUS_TEMUAN_LABELS,
  type StatusTemuan,
  type TemuanDoc,
} from "@/lib/sipmi-types";

function badgeClass(status: string) {
  if (status === "ditutup") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["menunggu_verifikasi", "observasi"].includes(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (["mayor", "terbuka"].includes(status)) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export default function AuditorTemuanPage() {
  const { user, profile } = useFirebase();
  const [temuanList, setTemuanList] = useState<TemuanDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"semua" | StatusTemuan>(
    "semua",
  );

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const scope =
        profile.role === "admin" ? [] : [where("auditorId", "==", user.uid)];
      const data = await listTemuan(scope);
      setTemuanList(data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat daftar temuan.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return temuanList.filter((t) => {
      if (statusFilter !== "semua" && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.kode.toLowerCase().includes(q) ||
        t.deskripsi.toLowerCase().includes(q) ||
        (t.kodeInstrumen ?? "").toLowerCase().includes(q)
      );
    });
  }, [temuanList, search, statusFilter]);

  return (
    <AuditorPageShell>
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-slate-500">
          Panel Auditor / Daftar Temuan
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Temuan Audit
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Pantau seluruh temuan ketidaksesuaian dari kelas yang Anda audit.
        </p>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode temuan atau deskripsi..."
          className="sm:max-w-xs"
        />
        <Select
          aria-label="Filter status temuan"
          className="w-full sm:w-56"
          selectedKey={statusFilter}
          onSelectionChange={(key) => {
            if (key == null) return;
            setStatusFilter(String(key) as "semua" | StatusTemuan);
          }}
        >
          <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem id="semua">Semua Status</SelectItem>
            <SelectItem id="terbuka">Terbuka</SelectItem>
            <SelectItem id="menunggu_tindakan">Menunggu Tindakan</SelectItem>
            <SelectItem id="dalam_perbaikan">Dalam Perbaikan</SelectItem>
            <SelectItem id="menunggu_verifikasi">Menunggu Verifikasi</SelectItem>
            <SelectItem id="ditutup">Ditutup</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="rounded-sm border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat temuan…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileWarning className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Tidak ada temuan yang cocok
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <article
              key={t.id}
              className="rounded-sm border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {t.kode}
                  </span>
                  <span
                    className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                      t.kategori,
                    )}`}
                  >
                    {KATEGORI_TEMUAN_LABELS[t.kategori]}
                  </span>
                  {t.kodeInstrumen && (
                    <span className="text-xs text-slate-500">
                      Instrumen: {t.kodeInstrumen}
                    </span>
                  )}
                </div>
                <span
                  className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                    t.status,
                  )}`}
                >
                  {STATUS_TEMUAN_LABELS[t.status]}
                </span>
              </div>
              <p className="mt-2.5 text-sm text-slate-800">{t.deskripsi}</p>
              {(t.akibat || t.rekomendasi) && (
                <div className="mt-3 grid gap-3 rounded-sm bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-slate-700">Akibat</p>
                    <p className="mt-0.5">{t.akibat || "—"}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700">Rekomendasi</p>
                    <p className="mt-0.5">{t.rekomendasi || "—"}</p>
                  </div>
                </div>
              )}
              <p className="mt-3 text-xs text-slate-500">
                Tenggat perbaikan: {formatTanggalId(t.tenggat)}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
    </AuditorPageShell>
  );
}
