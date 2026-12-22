import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ClipboardCheck,
  Download,
  ExternalLink,
  Lock,
  ArrowUpRight,
} from "lucide-react";

import { auth } from "@/lib/auth";
import { getDosenAuditsData } from "@/lib/dosen-queries";
import {
  HASIL_CHECKLIST_LABELS,
  STATUS_AUDIT_LABELS,
  formatTanggalIndo,
  formatWaktuIndo,
  getStatusBadgeClass,
} from "@/lib/dosen-shared";

export const instant = false;

export default async function DosenAuditPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id || session.user.role !== "dosen") {
    redirect("/login");
  }

  const audits = getDosenAuditsData(session.user.id);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-slate-500">
          Dosen / Hasil Audit
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Hasil Audit Mutu Kelas
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Tinjau skor, status pemeriksaan, rincian checklist instrumen, dan
          catatan evaluasi dari auditor untuk setiap kelas Anda.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-sm border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <Lock size={16} className="mt-0.5 shrink-0 text-slate-600" />
        <p>
          Mode <strong className="text-slate-900">hanya baca</strong> — dosen
          tidak dapat mengubah hasil penilaian, skor, atau catatan auditor.
        </p>
      </div>

      {audits.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <ClipboardCheck className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Belum ada data audit untuk kelas Anda
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {audits.map((audit) => (
            <article
              key={audit.id}
              className="overflow-hidden rounded-sm border border-slate-200 bg-white"
            >
              <div className="grid gap-4 border-b border-slate-100 p-5 lg:grid-cols-[1fr_auto] lg:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-sm bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {audit.kelas.kodeMK}
                    </span>
                    <span className="text-xs text-slate-500">
                      Kelas {audit.kelas.namaKelas} · {audit.periodeAuditNama}
                    </span>
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                        audit.status,
                      )}`}
                    >
                      {STATUS_AUDIT_LABELS[audit.status]}
                    </span>
                  </div>

                  <h2 className="text-lg font-semibold text-slate-900">
                    {audit.kelas.namaMK}
                  </h2>

                  <p className="text-xs text-slate-500">
                    Auditor:{" "}
                    <strong className="font-medium text-slate-700">
                      {audit.auditorNama}
                    </strong>{" "}
                    · Tanggal audit: {formatTanggalIndo(audit.tanggalAudit)} ·{" "}
                    Checklist dinilai: {audit.jumlahDinilai}/{audit.items.length}
                  </p>
                </div>

                <div className="flex items-center gap-5 border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0">
                  <div className="text-left lg:text-right">
                    <p className="text-xs text-slate-500">Skor Audit</p>
                    <p className="text-2xl font-semibold tracking-tight text-slate-900">
                      {audit.skor !== null ? audit.skor : "—"}
                    </p>
                    {audit.skor !== null && (
                      <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-slate-900"
                          style={{
                            width: `${Math.min(100, Math.max(0, audit.skor))}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {audit.jumlahTemuan > 0 && (
                    <Link
                      href="/dashboard/dosen/temuan"
                      className="inline-flex h-9 items-center gap-1.5 border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {audit.jumlahTemuan} Temuan
                      <ArrowUpRight size={13} />
                    </Link>
                  )}
                </div>
              </div>

              {audit.kesimpulan && (
                <div className="border-b border-slate-100 bg-slate-50 px-5 py-3.5 text-sm text-slate-700">
                  <span className="font-semibold text-slate-900">
                    Kesimpulan Auditor:
                  </span>{" "}
                  {audit.kesimpulan}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-white text-xs font-medium uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Instrumen</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3 text-center">Bobot</th>
                      <th className="px-4 py-3">Hasil</th>
                      <th className="px-4 py-3">Catatan Auditor &amp; Bukti</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {audit.items.map((item) => (
                      <tr key={item.id} className="align-top">
                        <td className="px-5 py-3.5">
                          <p className="font-mono text-xs font-semibold text-slate-700">
                            {item.kodeInstrumen}
                          </p>
                          <p className="mt-1 text-slate-800">
                            {item.pertanyaan}
                          </p>
                          {item.dinilaiPada && (
                            <p className="mt-1 text-[11px] text-slate-400">
                              Dinilai {formatWaktuIndo(item.dinilaiPada)} oleh{" "}
                              {item.dinilaiOlehNama}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                          {item.kategori}
                        </td>
                        <td className="px-4 py-3.5 text-center font-medium text-slate-700">
                          {item.bobot}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                              item.hasil,
                            )}`}
                          >
                            {HASIL_CHECKLIST_LABELS[item.hasil]}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-xs leading-5 text-slate-600">
                            {item.catatan || "Belum ada catatan."}
                          </p>
                          {item.bukti.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {item.bukti.map((b) => (
                                <a
                                  key={b.id}
                                  href={b.url}
                                  target={
                                    b.isExternalLink ? "_blank" : undefined
                                  }
                                  rel={
                                    b.isExternalLink
                                      ? "noopener noreferrer"
                                      : undefined
                                  }
                                  className="inline-flex items-center gap-1 rounded-sm border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                >
                                  {b.isExternalLink ? (
                                    <ExternalLink size={11} />
                                  ) : (
                                    <Download size={11} />
                                  )}
                                  {b.namaFile}
                                </a>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
