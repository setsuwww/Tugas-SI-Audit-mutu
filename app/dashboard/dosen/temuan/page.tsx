"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowUpRight, FileWarning } from "lucide-react";

import { useFirebase } from "@/components/firebase/firebase-provider";
import { listTemuan, where } from "@/lib/firestore-service";
import {
  formatTanggalId,
  KATEGORI_TEMUAN_LABELS,
  STATUS_TEMUAN_LABELS,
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

export default function DosenTemuanPage() {
  const { user, profile } = useFirebase();
  const [temuanList, setTemuanList] = useState<TemuanDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const scope =
        profile.role === "admin" ? [] : [where("dosenId", "==", user.uid)];
      const data = await listTemuan(scope);
      setTemuanList(data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat temuan audit.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Panel Dosen / Temuan Auditor
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Temuan Audit pada Kelas Anda
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Daftar seluruh temuan yang perlu ditindaklanjuti dengan rencana
            tindakan korektif.
          </p>
        </div>
        <Link
          href="/dashboard/dosen/tindakan-korektif"
          className="inline-flex w-fit items-center gap-1.5 rounded-sm border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          Kelola Tindakan Korektif
          <ArrowUpRight size={14} />
        </Link>
      </section>

      {loading ? (
        <div className="rounded-sm border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat temuan…
        </div>
      ) : temuanList.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileWarning className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Belum ada temuan audit pada kelas Anda
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {temuanList.map((t) => (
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
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Tenggat: {formatTanggalId(t.tenggat)} · Auditor:{" "}
                  {t.dibuatOlehNama ?? "Auditor"}
                </span>
                <Link
                  href="/dashboard/dosen/tindakan-korektif"
                  className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
                >
                  Tindak lanjuti
                  <ArrowUpRight size={12} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
