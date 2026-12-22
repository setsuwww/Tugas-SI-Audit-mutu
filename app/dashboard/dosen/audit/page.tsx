"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ClipboardCheck, Lock } from "lucide-react";

import { useFirebase } from "@/components/firebase/firebase-provider";
import { listAuditItems, listAudits, where } from "@/lib/firestore-service";
import {
  formatTanggalId,
  HASIL_CHECKLIST_LABELS,
  STATUS_AUDIT_LABELS,
  type AuditDoc,
  type AuditItemDoc,
} from "@/lib/sipmi-types";

function badgeClass(status: string) {
  if (["selesai", "sesuai"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["observasi", "menunggu_review"].includes(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (["tidak_sesuai", "dibatalkan"].includes(status)) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export default function DosenAuditPage() {
  const { user, profile } = useFirebase();
  const [audits, setAudits] = useState<AuditDoc[]>([]);
  const [items, setItems] = useState<AuditItemDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const scope =
        profile.role === "admin" ? [] : [where("dosenId", "==", user.uid)];
      const [a, it] = await Promise.all([
        listAudits(scope),
        listAuditItems(scope),
      ]);
      setAudits(a);
      setItems(it.sort((x, y) => (x.urutan ?? 0) - (y.urutan ?? 0)));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat hasil audit.",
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
      <section>
        <p className="text-sm font-medium text-slate-500">
          Panel Dosen / Hasil Audit (Baca Saja)
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Hasil Audit Kelas Anda
        </h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
          <Lock size={14} />
          Penilaian auditor bersifat baca saja bagi dosen.
        </p>
      </section>

      {loading ? (
        <div className="rounded-sm border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat hasil audit…
        </div>
      ) : audits.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <ClipboardCheck className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Belum ada audit yang dijadwalkan untuk kelas Anda
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {audits.map((a) => {
            const auditItems = items.filter((i) => i.auditId === a.id);
            return (
              <article
                key={a.id}
                className="overflow-hidden rounded-sm border border-slate-200 bg-white"
              >
                <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">
                        {a.kodeMK ?? a.kelasId}
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                          a.status,
                        )}`}
                      >
                        {STATUS_AUDIT_LABELS[a.status]}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                      {a.namaMK ?? "Kelas"} — {a.namaKelas ?? "-"}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {a.periodeAuditNama} · Auditor: {a.auditorNama ?? "—"} ·
                      Jadwal: {formatTanggalId(a.tanggalAudit)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-500">Skor Akhir</p>
                    <p className="text-2xl font-semibold text-slate-900">
                      {typeof a.skor === "number" ? `${a.skor}` : "—"}
                    </p>
                  </div>
                </div>

                {a.kesimpulan && (
                  <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-sm text-slate-700">
                    <span className="font-semibold">Kesimpulan Auditor: </span>
                    {a.kesimpulan}
                  </div>
                )}

                <div className="divide-y divide-slate-100">
                  {auditItems.length === 0 ? (
                    <p className="p-5 text-xs text-slate-500">
                      Belum ada item checklist.
                    </p>
                  ) : (
                    auditItems.map((it) => (
                      <div
                        key={it.id}
                        className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-start"
                      >
                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            {it.kodeInstrumen} · Bobot {it.bobotSnapshot}
                          </p>
                          <p className="mt-0.5 text-sm text-slate-800">
                            {it.pertanyaanSnapshot}
                          </p>
                          {it.catatan && (
                            <p className="mt-1 text-xs text-slate-500">
                              Catatan auditor: {it.catatan}
                            </p>
                          )}
                        </div>
                        <span
                          className={`h-fit w-fit rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                            it.hasil,
                          )}`}
                        >
                          {HASIL_CHECKLIST_LABELS[it.hasil]}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
