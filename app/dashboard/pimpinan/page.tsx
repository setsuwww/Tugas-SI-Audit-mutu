import {
  BookOpen,
  ClipboardCheck,
  AlertTriangle,
  CheckCircle2,
  Star,
} from "lucide-react";
import { getLocalStore } from "@/lib/local-store";

export const instant = false;

export default function PimpinanDashboardPage() {
  const store = getLocalStore();

  const scoredAudits = store.audits.filter((a) => a.skor !== null);
  const avgAuditScore =
    scoredAudits.length > 0
      ? (
          scoredAudits.reduce((sum, a) => sum + (a.skor ?? 0), 0) /
          scoredAudits.length
        ).toFixed(1)
      : "—";

  const openTemuan = store.temuan.filter((t) => t.status !== "ditutup").length;
  const closedTemuan = store.temuan.filter((t) => t.status === "ditutup").length;

  const avgEvaluasi =
    store.evaluasi.length > 0
      ? (
          store.evaluasi.reduce((sum, e) => sum + e.skorRata, 0) /
          store.evaluasi.length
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
          tindakan korektif, serta rata-rata evaluasi mahasiswa.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total Kelas Diaudit",
            value: String(store.audits.length),
            desc: `${store.kelas.length} kelas aktif`,
            icon: BookOpen,
          },
          {
            label: "Rata-rata Skor Audit",
            value: avgAuditScore === "—" ? "—" : `${avgAuditScore}`,
            desc: `${scoredAudits.length} kelas sudah dinilai`,
            icon: ClipboardCheck,
          },
          {
            label: "Temuan Aktif / Ditutup",
            value: `${openTemuan} / ${closedTemuan}`,
            desc: `${store.tindakan.length} rencana tindakan korektif`,
            icon: AlertTriangle,
          },
          {
            label: "Rata-rata Evaluasi Mahasiswa",
            value: avgEvaluasi === "—" ? "—" : `${avgEvaluasi} / 5`,
            desc: `${store.evaluasi.length} respon terkumpul`,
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
                {card.value}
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
              {store.audits.map((a) => {
                const k = store.kelas.find((item) => item.id === a.kelasId);
                return (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {k ? `${k.kodeMK} — ${k.namaMK} (${k.namaKelas})` : a.kelasId}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {k?.prodiNama ?? "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {k?.dosenNama ?? "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 rounded-sm border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                        <CheckCircle2 size={12} />
                        {a.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {a.skor !== null ? a.skor : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
