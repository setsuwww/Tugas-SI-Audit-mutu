import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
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

import { auth } from "@/lib/auth";
import { getDosenDashboardData } from "@/lib/dosen-queries";
import {
  KATEGORI_TEMUAN_LABELS,
  STATUS_AUDIT_LABELS,
  STATUS_TEMUAN_LABELS,
  STATUS_TINDAKAN_LABELS,
  formatTanggalIndo,
  getStatusBadgeClass,
  isOverdue,
} from "@/lib/dosen-shared";

export const instant = false;

export default async function DosenDashboardPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id || session.user.role !== "dosen") {
    redirect("/login");
  }

  const { stats, kelasRingkasan, prioritasTemuan, tindakanAktif } =
    getDosenDashboardData(session.user.id);

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Dashboard / Ringkasan Dosen
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Selamat datang, {session.user.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Kelola bukti pembelajaran kelas yang Anda ampu, pantau hasil audit
            mutu, dan tindak lanjuti setiap temuan auditor secara terdokumentasi.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-sm border border-slate-200 bg-white px-3 py-2">
          <GraduationCap size={16} className="text-slate-600" />
          <span className="text-xs font-medium text-slate-700">
            {session.user.nidnNim
              ? `NIDN ${session.user.nidnNim}`
              : "Dosen Pengampu"}
          </span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Kelas Diampu",
            value: stats.totalKelas,
            sub: `${stats.auditSelesai}/${stats.totalAudit} audit selesai`,
            icon: BookOpen,
          },
          {
            label: "Bukti Pembelajaran",
            value: stats.totalBuktiPembelajaran,
            sub: `${stats.totalBuktiPerbaikan} bukti perbaikan terunggah`,
            icon: FileCheck2,
          },
          {
            label: "Temuan Terbuka",
            value: stats.temuanTerbuka,
            sub: `${stats.temuanDitutup} ditutup dari ${stats.totalTemuan} temuan`,
            icon: FileWarning,
          },
          {
            label: "Rata-Rata Skor Audit",
            value:
              stats.rataRataSkor !== null ? `${stats.rataRataSkor}` : "—",
            sub: `${stats.menungguVerifikasi} tindakan menunggu verifikasi`,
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
                {card.value}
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
          Anda dapat mengunggah bukti pembelajaran, melihat hasil audit,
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

        <div className="grid gap-4 lg:grid-cols-3">
          {kelasRingkasan.map((k) => (
            <div
              key={k.id}
              className="flex flex-col justify-between rounded-sm border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {k.kodeMK} · Kelas {k.namaKelas}
                  </p>
                  {k.auditStatus && (
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                        k.auditStatus,
                      )}`}
                    >
                      {STATUS_AUDIT_LABELS[k.auditStatus]}
                    </span>
                  )}
                </div>

                <h3 className="mt-2 text-base font-semibold text-slate-900">
                  {k.namaMK}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {k.jadwal} · {k.sks} SKS · {k.jumlahMahasiswa} mhs
                </p>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center">
                <div>
                  <p className="text-xs text-slate-500">Bukti</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {k.jumlahBukti}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Skor</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {k.auditSkor !== null ? k.auditSkor : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Temuan</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {k.temuanTerbuka}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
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
            {prioritasTemuan.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Tidak ada temuan terbuka saat ini.
              </p>
            ) : (
              prioritasTemuan.map((t) => {
                const overdue = isOverdue(t.tenggat, false);
                return (
                  <div key={t.id} className="p-4 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-800">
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
                      </div>
                      <span
                        className={`text-xs ${
                          overdue
                            ? "font-medium text-red-600"
                            : "text-slate-500"
                        }`}
                      >
                        Tenggat: {formatTanggalIndo(t.tenggat)}
                      </span>
                    </div>

                    <p className="mt-2 line-clamp-2 text-sm text-slate-700">
                      {t.deskripsi}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <p className="text-xs text-slate-500">
                        {t.kelas.namaMK} — Kelas {t.kelas.namaKelas}
                      </p>
                      <Link
                        href={
                          t.tindakan
                            ? `/dashboard/dosen/tindakan-korektif?tindakanId=${t.tindakan.id}`
                            : `/dashboard/dosen/tindakan-korektif?temuanId=${t.id}`
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:underline"
                      >
                        {t.tindakan ? "Kelola Tindakan" : "Buat Rencana"}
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
            {tindakanAktif.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Belum ada rencana tindakan korektif.
              </p>
            ) : (
              tindakanAktif.map((tk) => (
                <div key={tk.id} className="p-4 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {tk.kodeTemuan}
                    </span>
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                        tk.status,
                      )}`}
                    >
                      {STATUS_TINDAKAN_LABELS[tk.status]}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-700">
                    {tk.koreksi}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {tk.kelas.namaMK} ({tk.kelas.namaKelas})
                    </span>
                    <span>Target: {formatTanggalIndo(tk.batasWaktu)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
