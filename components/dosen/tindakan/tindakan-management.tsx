"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Download,
  ExternalLink,
  FileText,
  History,
  Link2,
  Lock,
  Pencil,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import {
  createTindakanKorektifAction,
  deleteBuktiPerbaikanAction,
  startPelaksanaanTindakanAction,
  submitHasilPerbaikanAction,
  submitTindakanKorektifAction,
  updateTindakanKorektifAction,
  uploadBuktiPerbaikanAction,
} from "@/app/dashboard/dosen/action";
import type { DosenTindakanDetail } from "@/lib/dosen-queries";
import {
  HASIL_VERIFIKASI_LABELS,
  KATEGORI_TEMUAN_LABELS,
  STATUS_TEMUAN_LABELS,
  STATUS_TINDAKAN_LABELS,
  formatTanggalIndo,
  formatUkuranFile,
  formatWaktuIndo,
  getStatusBadgeClass,
  isOverdue,
} from "@/lib/dosen-shared";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type TemuanSiap = {
  id: string;
  kode: string;
  kategori: string;
  deskripsi: string;
  tenggat: string;
  namaMK: string;
  namaKelas: string;
  rekomendasi: string;
};

type Props = {
  tindakanList: DosenTindakanDetail[];
  temuanSiapTindakan: TemuanSiap[];
  initialTemuanId?: string;
  initialTindakanId?: string;
};

type FilterKey =
  | "semua"
  | "draft_ditolak"
  | "diajukan"
  | "pelaksanaan"
  | "menunggu_verifikasi"
  | "ditutup";

export function TindakanManagement({
  tindakanList,
  temuanSiapTindakan,
  initialTemuanId,
  initialTindakanId,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [filter, setFilter] = useState<FilterKey>("semua");
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>(
    () => {
      const init: Record<string, boolean> = {};
      if (initialTindakanId) init[initialTindakanId] = true;
      return init;
    },
  );

  // Dialog Buat / Ubah Rencana
  const defaultNewTemuan =
    (initialTemuanId &&
      temuanSiapTindakan.find((t) => t.id === initialTemuanId)) ||
    null;

  const [planDialogMode, setPlanDialogMode] = useState<
    "create" | "edit" | null
  >(defaultNewTemuan ? "create" : null);
  const [selectedTemuan, setSelectedTemuan] = useState<TemuanSiap | null>(
    defaultNewTemuan,
  );
  const [editingTindakan, setEditingTindakan] =
    useState<DosenTindakanDetail | null>(null);
  const [akarMasalah, setAkarMasalah] = useState("");
  const [koreksi, setKoreksi] = useState("");
  const [tindakanPencegahan, setTindakanPencegahan] = useState("");
  const [batasWaktu, setBatasWaktu] = useState(
    defaultNewTemuan?.tenggat ?? "",
  );

  // Dialog Pelaksanaan
  const [execTarget, setExecTarget] = useState<DosenTindakanDetail | null>(
    null,
  );
  const [catatanPelaksanaan, setCatatanPelaksanaan] = useState("");

  // Dialog Unggah Bukti Perbaikan
  const [evidenceTarget, setEvidenceTarget] =
    useState<DosenTindakanDetail | null>(null);
  const [uploadMode, setUploadMode] = useState<"file" | "link">("file");
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [namaDokumen, setNamaDokumen] = useState("");
  const [keteranganBukti, setKeteranganBukti] = useState("");

  const filtered = useMemo(() => {
    return tindakanList.filter((tk) => {
      if (filter === "semua") return true;
      if (filter === "draft_ditolak") {
        return tk.status === "draft" || tk.status === "ditolak";
      }
      if (filter === "diajukan") return tk.status === "diajukan";
      if (filter === "pelaksanaan") {
        return tk.status === "disetujui" || tk.status === "dikerjakan";
      }
      if (filter === "menunggu_verifikasi") {
        return tk.status === "selesai" && tk.temuan.status !== "ditutup";
      }
      if (filter === "ditutup") return tk.temuan.status === "ditutup";
      return true;
    });
  }, [tindakanList, filter]);

  const counts = useMemo(
    () => ({
      perluRencana: temuanSiapTindakan.length,
      draftDitolak: tindakanList.filter(
        (tk) => tk.status === "draft" || tk.status === "ditolak",
      ).length,
      diajukan: tindakanList.filter((tk) => tk.status === "diajukan").length,
      pelaksanaan: tindakanList.filter(
        (tk) => tk.status === "disetujui" || tk.status === "dikerjakan",
      ).length,
      menungguVerifikasi: tindakanList.filter(
        (tk) => tk.status === "selesai" && tk.temuan.status !== "ditutup",
      ).length,
      ditutup: tindakanList.filter((tk) => tk.temuan.status === "ditutup")
        .length,
    }),
    [tindakanList, temuanSiapTindakan],
  );

  function openCreateDialog(temuan: TemuanSiap) {
    setSelectedTemuan(temuan);
    setEditingTindakan(null);
    setAkarMasalah("");
    setKoreksi("");
    setTindakanPencegahan("");
    setBatasWaktu(temuan.tenggat);
    setPlanDialogMode("create");
  }

  function openEditDialog(tk: DosenTindakanDetail) {
    setEditingTindakan(tk);
    setSelectedTemuan(null);
    setAkarMasalah(tk.akarMasalah);
    setKoreksi(tk.koreksi);
    setTindakanPencegahan(tk.tindakanPencegahan);
    setBatasWaktu(tk.batasWaktu);
    setPlanDialogMode("edit");
  }

  function handleSavePlan(langsungAjukan: boolean) {
    if (planDialogMode === "create" && selectedTemuan) {
      startTransition(async () => {
        const res = await createTindakanKorektifAction({
          temuanId: selectedTemuan.id,
          akarMasalah,
          koreksi,
          tindakanPencegahan,
          batasWaktu,
          langsungAjukan,
        });
        if (res.success) {
          toast.success(res.message);
          setPlanDialogMode(null);
          router.refresh();
        } else {
          toast.error(res.message);
        }
      });
    } else if (planDialogMode === "edit" && editingTindakan) {
      startTransition(async () => {
        const res = await updateTindakanKorektifAction({
          tindakanId: editingTindakan.id,
          akarMasalah,
          koreksi,
          tindakanPencegahan,
          batasWaktu,
          langsungAjukan,
        });
        if (res.success) {
          toast.success(res.message);
          setPlanDialogMode(null);
          router.refresh();
        } else {
          toast.error(res.message);
        }
      });
    }
  }

  function handleSubmitExisting(tindakanId: string) {
    startTransition(async () => {
      const res = await submitTindakanKorektifAction(tindakanId);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function openExecDialog(tk: DosenTindakanDetail) {
    setExecTarget(tk);
    setCatatanPelaksanaan(tk.catatanPelaksanaan);
  }

  function handleSavePelaksanaan(e: React.FormEvent) {
    e.preventDefault();
    if (!execTarget) return;

    startTransition(async () => {
      const res = await startPelaksanaanTindakanAction({
        tindakanId: execTarget.id,
        catatanPelaksanaan,
      });
      if (res.success) {
        toast.success(res.message);
        setExecTarget(null);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function openEvidenceDialog(tk: DosenTindakanDetail) {
    setEvidenceTarget(tk);
    setUploadMode("file");
    setFileToUpload(null);
    setLinkUrl("");
    setNamaDokumen("");
    setKeteranganBukti("");
  }

  function handleUploadEvidence(e: React.FormEvent) {
    e.preventDefault();
    if (!evidenceTarget) return;

    const formData = new FormData();
    formData.set("tindakanId", evidenceTarget.id);
    formData.set("namaDokumen", namaDokumen);
    formData.set("keterangan", keteranganBukti);

    if (uploadMode === "file") {
      if (!fileToUpload) {
        toast.error("Pilih berkas bukti perbaikan terlebih dahulu.");
        return;
      }
      formData.set("file", fileToUpload);
    } else {
      if (!linkUrl.trim()) {
        toast.error("Masukkan tautan bukti perbaikan terlebih dahulu.");
        return;
      }
      formData.set("linkUrl", linkUrl.trim());
    }

    startTransition(async () => {
      const res = await uploadBuktiPerbaikanAction(formData);
      if (res.success) {
        toast.success(res.message);
        setEvidenceTarget(null);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDeleteEvidence(buktiId: string) {
    startTransition(async () => {
      const res = await deleteBuktiPerbaikanAction(buktiId);
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleSubmitForVerification(tk: DosenTindakanDetail) {
    startTransition(async () => {
      const res = await submitHasilPerbaikanAction({
        tindakanId: tk.id,
        catatanPelaksanaan: tk.catatanPelaksanaan,
      });
      if (res.success) {
        toast.success(res.message);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-slate-500">
          Dosen / Tindakan Korektif &amp; Riwayat
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Tindakan Korektif &amp; Riwayat Perbaikan
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Buat rencana tindakan korektif, ajukan ke auditor, laksanakan
          perbaikan, unggah bukti perbaikan, dan pantau status verifikasi.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Perlu Rencana", value: counts.perluRencana },
          { label: "Draft / Ditolak", value: counts.draftDitolak },
          { label: "Diajukan", value: counts.diajukan },
          { label: "Pelaksanaan", value: counts.pelaksanaan },
          { label: "Menunggu Verifikasi", value: counts.menungguVerifikasi },
          { label: "Ditutup Auditor", value: counts.ditutup },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-sm border border-slate-200 bg-white p-3.5"
          >
            <p className="text-[11px] font-medium text-slate-500">
              {stat.label}
            </p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {temuanSiapTindakan.length > 0 && (
        <section className="rounded-sm border border-orange-200 bg-orange-50/60 p-5">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Temuan Belum Memiliki Rencana Tindakan Korektif (
              {temuanSiapTindakan.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Segera susun analisis akar masalah dan rencana perbaikan untuk
              diajukan kepada auditor.
            </p>
          </div>

          <div className="space-y-3">
            {temuanSiapTindakan.map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between gap-4 rounded-sm border border-orange-200 bg-white p-4 lg:flex-row lg:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {t.kode}
                    </span>
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                        t.kategori,
                      )}`}
                    >
                      {t.kategori}
                    </span>
                    <span className="text-xs text-slate-500">
                      {t.namaMK} (Kelas {t.namaKelas}) · Tenggat{" "}
                      {formatTanggalIndo(t.tenggat)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{t.deskripsi}</p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onPress={() => openCreateDialog(t)}
                  className="shrink-0"
                >
                  <Plus size={14} />
                  Buat Rencana
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "semua", label: "Semua" },
            { key: "draft_ditolak", label: "Draft / Ditolak" },
            { key: "diajukan", label: "Diajukan" },
            { key: "pelaksanaan", label: "Disetujui / Dikerjakan" },
            { key: "menunggu_verifikasi", label: "Menunggu Verifikasi" },
            { key: "ditutup", label: "Ditutup" },
          ] as { key: FilterKey; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === tab.key
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Tidak ada tindakan korektif pada kategori status ini.
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((tk) => {
            const isClosed = tk.temuan.status === "ditutup";
            const overdue = isOverdue(tk.batasWaktu, isClosed);
            const canEditOrSubmit =
              tk.status === "draft" || tk.status === "ditolak";
            const canExecute =
              tk.status === "disetujui" || tk.status === "dikerjakan";
            const canSubmitVerification =
              tk.status === "dikerjakan" && tk.buktiPerbaikan.length > 0;
            const historyOpen = !!expandedHistory[tk.id];

            return (
              <article
                key={tk.id}
                id={`tindakan-${tk.id}`}
                className={`overflow-hidden rounded-sm border bg-white ${
                  initialTindakanId === tk.id
                    ? "border-slate-900"
                    : "border-slate-200"
                }`}
              >
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 lg:flex-row lg:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {tk.temuan.kode}
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                          tk.temuan.kategori,
                        )}`}
                      >
                        {KATEGORI_TEMUAN_LABELS[tk.temuan.kategori]}
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                          tk.status,
                        )}`}
                      >
                        Tindakan: {STATUS_TINDAKAN_LABELS[tk.status]}
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                          tk.temuan.status,
                        )}`}
                      >
                        Temuan: {STATUS_TEMUAN_LABELS[tk.temuan.status]}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-slate-900">
                      {tk.kelas.kodeMK} — {tk.kelas.namaMK} (Kelas{" "}
                      {tk.kelas.namaKelas})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Auditor: {tk.audit.auditorNama} · Target selesai:{" "}
                      <span
                        className={
                          overdue ? "font-semibold text-red-600" : "text-slate-700"
                        }
                      >
                        {formatTanggalIndo(tk.batasWaktu)}
                      </span>{" "}
                      · Tenggat temuan: {formatTanggalIndo(tk.temuan.tenggat)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canEditOrSubmit && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          isDisabled={isPending}
                          onPress={() => openEditDialog(tk)}
                        >
                          <Pencil size={13} />
                          Ubah Rencana
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          isDisabled={isPending}
                          onPress={() => handleSubmitExisting(tk.id)}
                        >
                          <Send size={13} />
                          Ajukan ke Auditor
                        </Button>
                      </>
                    )}

                    {canExecute && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          isDisabled={isPending}
                          onPress={() => openExecDialog(tk)}
                        >
                          <Play size={13} />
                          {tk.status === "disetujui"
                            ? "Mulai Kerjakan"
                            : "Update Progres"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          isDisabled={isPending}
                          onPress={() => openEvidenceDialog(tk)}
                        >
                          <Upload size={13} />
                          Unggah Bukti Perbaikan
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          isDisabled={isPending || !canSubmitVerification}
                          onPress={() => handleSubmitForVerification(tk)}
                        >
                          <CheckCircle2 size={13} />
                          Ajukan Verifikasi
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-4 p-5">
                  <div className="rounded-sm bg-slate-50 p-3.5 text-sm text-slate-700">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Ringkasan Temuan Auditor
                    </p>
                    <p className="mt-1 leading-6">{tk.temuan.deskripsi}</p>
                  </div>

                  <div className="grid gap-4 text-sm md:grid-cols-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Akar Masalah
                      </p>
                      <p className="mt-1 leading-6 text-slate-700">
                        {tk.akarMasalah}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Rencana Koreksi
                      </p>
                      <p className="mt-1 leading-6 text-slate-700">
                        {tk.koreksi}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Tindakan Pencegahan
                      </p>
                      <p className="mt-1 leading-6 text-slate-700">
                        {tk.tindakanPencegahan || "—"}
                      </p>
                    </div>
                  </div>

                  {tk.catatanPersetujuan && (
                    <div
                      className={`rounded-sm border px-3.5 py-2.5 text-xs ${
                        tk.status === "ditolak"
                          ? "border-red-200 bg-red-50 text-red-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      <span className="font-semibold">
                        Catatan Peninjauan Auditor:
                      </span>{" "}
                      {tk.catatanPersetujuan}
                    </div>
                  )}

                  {tk.catatanPelaksanaan && (
                    <div className="rounded-sm border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">
                        Catatan Pelaksanaan Perbaikan:
                      </span>{" "}
                      {tk.catatanPelaksanaan}
                    </div>
                  )}

                  {tk.status === "diajukan" && (
                    <div className="flex items-center gap-2 rounded-sm border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                      <Clock3 size={14} className="shrink-0" />
                      Rencana sedang menunggu peninjauan &amp; persetujuan
                      auditor.
                    </div>
                  )}

                  {tk.status === "selesai" && !isClosed && (
                    <div className="flex items-center gap-2 rounded-sm border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                      <Lock size={14} className="shrink-0" />
                      Hasil perbaikan telah diajukan. Dosen tidak dapat
                      memverifikasi perbaikannya sendiri — menunggu verifikasi
                      dan penutupan temuan oleh Auditor.
                    </div>
                  )}

                  {canExecute && !canSubmitVerification && (
                    <p className="text-xs text-slate-500">
                      Catatan: Klik{" "}
                      <strong className="text-slate-700">
                        {tk.status === "disetujui"
                          ? "Mulai Kerjakan"
                          : "Unggah Bukti Perbaikan"}
                      </strong>{" "}
                      dan pastikan minimal 1 bukti perbaikan terunggah agar
                      tombol <em>Ajukan Verifikasi</em> aktif.
                    </p>
                  )}

                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Bukti Perbaikan ({tk.buktiPerbaikan.length})
                    </p>
                    {tk.buktiPerbaikan.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Belum ada bukti perbaikan yang diunggah.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 rounded-sm border border-slate-200">
                        {tk.buktiPerbaikan.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {b.isExternalLink ? (
                                <Link2
                                  size={15}
                                  className="shrink-0 text-slate-500"
                                />
                              ) : (
                                <FileText
                                  size={15}
                                  className="shrink-0 text-slate-500"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium text-slate-900">
                                  {b.namaFile}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {formatUkuranFile(b.ukuranByte)} ·{" "}
                                  {formatTanggalIndo(b.createdAt)} ·{" "}
                                  {b.keterangan}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <a
                                href={b.url}
                                target={b.isExternalLink ? "_blank" : undefined}
                                rel={
                                  b.isExternalLink
                                    ? "noopener noreferrer"
                                    : undefined
                                }
                                className="inline-flex h-7 items-center gap-1 rounded-sm border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                {b.isExternalLink ? (
                                  <>
                                    <ExternalLink size={12} />
                                    Buka
                                  </>
                                ) : (
                                  <>
                                    <Download size={12} />
                                    Unduh
                                  </>
                                )}
                              </a>
                              {tk.status !== "selesai" && (
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="icon-xs"
                                  aria-label="Hapus bukti perbaikan"
                                  isDisabled={isPending}
                                  onPress={() => handleDeleteEvidence(b.id)}
                                >
                                  <Trash2 size={12} />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {tk.verifikasi.length > 0 && (
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <ShieldCheck size={14} />
                        Hasil Verifikasi Auditor
                      </p>
                      <div className="space-y-2">
                        {tk.verifikasi.map((v) => (
                          <div
                            key={v.id}
                            className={`rounded-sm border p-3 text-xs ${
                              v.hasil === "efektif"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                : "border-red-200 bg-red-50 text-red-900"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold">
                                {HASIL_VERIFIKASI_LABELS[v.hasil]} —{" "}
                                {v.verifikatorNama}
                              </span>
                              <span>{formatWaktuIndo(v.createdAt)}</span>
                            </div>
                            <p className="mt-1">{v.catatan}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistory((prev) => ({
                          ...prev,
                          [tk.id]: !prev[tk.id],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
                    >
                      <History size={14} />
                      Riwayat Tindakan ({tk.riwayat.length})
                      {historyOpen ? (
                        <ChevronUp size={14} />
                      ) : (
                        <ChevronDown size={14} />
                      )}
                    </button>

                    {historyOpen && (
                      <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                        {[...tk.riwayat].reverse().map((entry) => (
                          <li key={entry.id} className="relative text-xs">
                            <span className="absolute -left-[21px] top-1 size-2 rounded-full bg-slate-400" />
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-900">
                                {entry.aksi}
                              </span>
                              <span
                                className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-medium ${getStatusBadgeClass(
                                  entry.statusBaru,
                                )}`}
                              >
                                {STATUS_TINDAKAN_LABELS[entry.statusBaru]}
                              </span>
                            </div>
                            <p className="mt-0.5 text-slate-600">
                              {entry.catatan}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {entry.aktor} ({entry.peran}) ·{" "}
                              {formatWaktuIndo(entry.waktu)}
                            </p>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Dialog Buat / Ubah Rencana Tindakan Korektif */}
      <Dialog
        isOpen={planDialogMode !== null}
        onOpenChange={(open) => {
          if (!open) setPlanDialogMode(null);
        }}
        className="sm:max-w-xl"
      >
        <DialogHeader>
          <DialogTitle>
            {planDialogMode === "create"
              ? "Buat Rencana Tindakan Korektif"
              : "Ubah Rencana Tindakan Korektif"}
          </DialogTitle>
          <DialogDescription>
            {planDialogMode === "create" && selectedTemuan
              ? `${selectedTemuan.kode} — ${selectedTemuan.namaMK} (Kelas ${selectedTemuan.namaKelas})`
              : editingTindakan
                ? `${editingTindakan.temuan.kode} — ${editingTindakan.kelas.namaMK}`
                : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {selectedTemuan?.rekomendasi && (
            <div className="rounded-sm bg-slate-50 p-3 text-xs text-slate-600">
              <strong className="text-slate-800">Rekomendasi Auditor:</strong>{" "}
              {selectedTemuan.rekomendasi}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="akar-masalah">Analisis Akar Masalah</Label>
            <textarea
              id="akar-masalah"
              rows={3}
              value={akarMasalah}
              onChange={(e) => setAkarMasalah(e.target.value)}
              placeholder="Jelaskan penyebab utama terjadinya ketidaksesuaian..."
              className="w-full rounded-none border border-transparent border-b-input bg-muted px-2 py-2 text-sm outline-none focus:border-b-ring"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rencana-koreksi">Rencana Tindakan Perbaikan</Label>
            <textarea
              id="rencana-koreksi"
              rows={3}
              value={koreksi}
              onChange={(e) => setKoreksi(e.target.value)}
              placeholder="Uraikan langkah konkret perbaikan yang akan dilaksanakan..."
              className="w-full rounded-none border border-transparent border-b-input bg-muted px-2 py-2 text-sm outline-none focus:border-b-ring"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tindakan-pencegahan">
              Tindakan Pencegahan (opsional)
            </Label>
            <textarea
              id="tindakan-pencegahan"
              rows={2}
              value={tindakanPencegahan}
              onChange={(e) => setTindakanPencegahan(e.target.value)}
              placeholder="Langkah agar masalah serupa tidak terulang..."
              className="w-full rounded-none border border-transparent border-b-input bg-muted px-2 py-2 text-sm outline-none focus:border-b-ring"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="batas-waktu">Target Tanggal Penyelesaian</Label>
            <Input
              id="batas-waktu"
              type="date"
              value={batasWaktu}
              onChange={(e) => setBatasWaktu(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            isDisabled={isPending}
            onPress={() => handleSavePlan(false)}
          >
            Simpan Draft
          </Button>
          <Button
            type="button"
            isDisabled={isPending}
            onPress={() => handleSavePlan(true)}
          >
            {isPending ? "Menyimpan..." : "Simpan & Ajukan"}
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Dialog Pelaksanaan Tindakan Perbaikan */}
      <Dialog
        isOpen={!!execTarget}
        onOpenChange={(open) => {
          if (!open) setExecTarget(null);
        }}
        className="sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>Catat Pelaksanaan Perbaikan</DialogTitle>
          <DialogDescription>
            {execTarget
              ? `${execTarget.temuan.kode} — ${execTarget.kelas.namaMK} (Kelas ${execTarget.kelas.namaKelas})`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSavePelaksanaan} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="catatan-pelaksanaan">
              Uraian Pelaksanaan Perbaikan
            </Label>
            <textarea
              id="catatan-pelaksanaan"
              rows={4}
              required
              value={catatanPelaksanaan}
              onChange={(e) => setCatatanPelaksanaan(e.target.value)}
              placeholder="Jelaskan progres atau tindakan perbaikan yang telah dilaksanakan..."
              className="w-full rounded-none border border-transparent border-b-input bg-muted px-2 py-2 text-sm outline-none focus:border-b-ring"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onPress={() => setExecTarget(null)}
              isDisabled={isPending}
            >
              Batal
            </Button>
            <Button type="submit" isDisabled={isPending}>
              {isPending ? "Menyimpan..." : "Simpan Progres"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Dialog Unggah Bukti Perbaikan */}
      <Dialog
        isOpen={!!evidenceTarget}
        onOpenChange={(open) => {
          if (!open) setEvidenceTarget(null);
        }}
        className="sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>Unggah Bukti Perbaikan</DialogTitle>
          <DialogDescription>
            {evidenceTarget
              ? `${evidenceTarget.temuan.kode} — ${evidenceTarget.kelas.namaMK}`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleUploadEvidence} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-sm bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setUploadMode("file")}
              className={`rounded-sm py-1.5 text-xs font-semibold ${
                uploadMode === "file"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Unggah Berkas
            </button>
            <button
              type="button"
              onClick={() => setUploadMode("link")}
              className={`rounded-sm py-1.5 text-xs font-semibold ${
                uploadMode === "link"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Tautan Dokumen
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nama-bukti-perbaikan">
              Nama Dokumen (opsional)
            </Label>
            <Input
              id="nama-bukti-perbaikan"
              value={namaDokumen}
              onChange={(e) => setNamaDokumen(e.target.value)}
              placeholder="Contoh: Berita-Acara-P9-P12-Signed.pdf"
            />
          </div>

          {uploadMode === "file" ? (
            <div className="space-y-1.5">
              <Label htmlFor="file-perbaikan">Pilih Berkas (Maks. 5 MB)</Label>
              <input
                id="file-perbaikan"
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.txt"
                onChange={(e) => setFileToUpload(e.target.files?.[0] ?? null)}
                className="block w-full rounded-sm border border-slate-200 bg-slate-50 p-2 text-sm text-slate-700 file:mr-3 file:rounded-sm file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-slate-700"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="link-perbaikan">URL Dokumen</Label>
              <Input
                id="link-perbaikan"
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="ket-perbaikan">Keterangan Bukti</Label>
            <textarea
              id="ket-perbaikan"
              rows={2}
              value={keteranganBukti}
              onChange={(e) => setKeteranganBukti(e.target.value)}
              placeholder="Jelaskan keterkaitan bukti ini dengan perbaikan temuan..."
              className="w-full rounded-none border border-transparent border-b-input bg-muted px-2 py-2 text-sm outline-none focus:border-b-ring"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onPress={() => setEvidenceTarget(null)}
              isDisabled={isPending}
            >
              Batal
            </Button>
            <Button type="submit" isDisabled={isPending}>
              {isPending ? "Mengunggah..." : "Unggah Bukti"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
