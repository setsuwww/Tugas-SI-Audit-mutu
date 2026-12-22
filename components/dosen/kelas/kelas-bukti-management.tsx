"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Search,
  Trash2,
  Upload,
  Users,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";

import { uploadBuktiPembelajaranAction, deleteBuktiPembelajaranAction } from "@/app/dashboard/dosen/action";
import type { DosenKelasDetail } from "@/lib/dosen-queries";
import {
  STATUS_AUDIT_LABELS,
  TIPE_BUKTI_LABELS,
  formatTanggalIndo,
  formatUkuranFile,
  getStatusBadgeClass,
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

type Props = {
  kelasList: DosenKelasDetail[];
  checklistOptions: { id: string; kelasId: string; label: string }[];
};

const TIPE_OPTIONS = [
  { value: "rps", label: "RPS" },
  { value: "absensi", label: "Absensi" },
  { value: "nilai", label: "Daftar Nilai" },
  { value: "materi", label: "Materi Pembelajaran" },
  { value: "soal_ujian", label: "Soal Ujian" },
  { value: "berita_acara", label: "Berita Acara" },
  { value: "lainnya", label: "Lainnya" },
] as const;

export function KelasBuktiManagement({ kelasList, checklistOptions }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [activeKelas, setActiveKelas] = useState<DosenKelasDetail | null>(null);
  const [uploadMode, setUploadMode] = useState<"file" | "link">("file");

  const [tipe, setTipe] = useState<string>("rps");
  const [auditItemId, setAuditItemId] = useState<string>("");
  const [namaDokumen, setNamaDokumen] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return kelasList;
    return kelasList.filter(
      (k) =>
        k.namaMK.toLowerCase().includes(q) ||
        k.kodeMK.toLowerCase().includes(q) ||
        k.namaKelas.toLowerCase().includes(q) ||
        k.prodiNama.toLowerCase().includes(q),
    );
  }, [kelasList, query]);

  const activeChecklist = useMemo(() => {
    if (!activeKelas) return [];
    return checklistOptions.filter((opt) => opt.kelasId === activeKelas.id);
  }, [activeKelas, checklistOptions]);

  function openUploadDialog(kelas: DosenKelasDetail) {
    setActiveKelas(kelas);
    setUploadMode("file");
    setTipe("rps");
    setAuditItemId("");
    setNamaDokumen("");
    setKeterangan("");
    setLinkUrl("");
    setSelectedFile(null);
  }

  function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeKelas) return;

    const formData = new FormData();
    formData.set("kelasId", activeKelas.id);
    formData.set("tipe", tipe);
    formData.set("auditItemId", auditItemId);
    formData.set("namaDokumen", namaDokumen);
    formData.set("keterangan", keterangan);

    if (uploadMode === "file") {
      if (!selectedFile) {
        toast.error("Pilih berkas terlebih dahulu.");
        return;
      }
      formData.set("file", selectedFile);
    } else {
      if (!linkUrl.trim()) {
        toast.error("Masukkan tautan dokumen terlebih dahulu.");
        return;
      }
      formData.set("linkUrl", linkUrl.trim());
    }

    startTransition(async () => {
      const result = await uploadBuktiPembelajaranAction(formData);
      if (result.success) {
        toast.success(result.message);
        setActiveKelas(null);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  function handleDelete(buktiId: string) {
    startTransition(async () => {
      const result = await deleteBuktiPembelajaranAction(buktiId);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Dosen / Kelas &amp; Bukti Pembelajaran
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Kelas yang Diampu &amp; Bukti Pembelajaran
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Lihat daftar kelas Anda dan unggah dokumen pendukung pemeriksaan
            auditor (RPS, absensi, nilai, materi, soal ujian, berita acara).
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari mata kuliah atau kelas..."
            className="bg-white pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Tidak ada kelas yang ditemukan
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Ubah kata kunci pencarian atau hubungi administrator jika kelas belum
            ditugaskan.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((kelas) => {
            const auditSelesai = kelas.audit?.status === "selesai";
            return (
              <article
                key={kelas.id}
                className="overflow-hidden rounded-sm border border-slate-200 bg-white"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {kelas.kodeMK}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        Kelas {kelas.namaKelas} · {kelas.sks} SKS ·{" "}
                        {kelas.prodiNama}
                      </span>
                      {kelas.audit && (
                        <span
                          className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
                            kelas.audit.status,
                          )}`}
                        >
                          Audit: {STATUS_AUDIT_LABELS[kelas.audit.status]}
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-semibold text-slate-900">
                      {kelas.namaMK}
                    </h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays size={13} />
                        {kelas.tahunAkademik}{" "}
                        {kelas.semester === "ganjil" ? "Ganjil" : "Genap"} ·{" "}
                        {kelas.jadwal}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users size={13} />
                        {kelas.jumlahMahasiswa}/{kelas.kuota} Mahasiswa ·{" "}
                        {kelas.jumlahPertemuanRencana} Pertemuan
                      </span>
                      {kelas.audit && (
                        <span>
                          Auditor:{" "}
                          <strong className="font-medium text-slate-700">
                            {kelas.audit.auditorNama}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/dashboard/dosen/audit"
                      className="inline-flex h-9 items-center gap-1.5 border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Lihat Hasil Audit
                      <ArrowUpRight size={13} />
                    </Link>

                    <Button
                      type="button"
                      size="sm"
                      onPress={() => openUploadDialog(kelas)}
                      isDisabled={isPending || kelas.audit?.status === "dibatalkan"}
                    >
                      <Upload size={14} />
                      Unggah Bukti
                    </Button>
                  </div>
                </div>

                <div className="p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Bukti Pembelajaran ({kelas.buktiPembelajaran.length})
                    </h3>
                    {auditSelesai && (
                      <span className="text-xs text-slate-500">
                        Audit selesai — bukti terkunci (tidak dapat dihapus)
                      </span>
                    )}
                  </div>

                  {kelas.buktiPembelajaran.length === 0 ? (
                    <div className="rounded-sm border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                      Belum ada bukti pembelajaran yang diunggah untuk kelas ini.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-sm border border-slate-200">
                      {kelas.buktiPembelajaran.map((b) => (
                        <div
                          key={b.id}
                          className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-sm bg-slate-100 text-slate-600">
                              {b.isExternalLink ? (
                                <Link2 size={16} />
                              ) : (
                                <FileText size={16} />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-sm font-medium text-slate-900">
                                  {b.namaFile}
                                </p>
                                <span className="rounded-sm bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                                  {TIPE_BUKTI_LABELS[b.tipe]}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {b.keterangan}
                              </p>
                              <p className="mt-1 text-[11px] text-slate-400">
                                {formatUkuranFile(b.ukuranByte)} · Diunggah{" "}
                                {formatTanggalIndo(b.createdAt)} oleh{" "}
                                {b.diunggahOlehNama}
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
                              className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {b.isExternalLink ? (
                                <>
                                  <ExternalLink size={13} />
                                  Buka
                                </>
                              ) : (
                                <>
                                  <Download size={13} />
                                  Unduh
                                </>
                              )}
                            </a>

                            {!auditSelesai && (
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon-sm"
                                aria-label="Hapus bukti"
                                isDisabled={isPending}
                                onPress={() => handleDelete(b.id)}
                              >
                                <Trash2 size={14} />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Dialog
        isOpen={!!activeKelas}
        onOpenChange={(open) => {
          if (!open) setActiveKelas(null);
        }}
        className="sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>Unggah Bukti Pembelajaran</DialogTitle>
          <DialogDescription>
            {activeKelas
              ? `${activeKelas.kodeMK} — ${activeKelas.namaMK} (Kelas ${activeKelas.namaKelas})`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-sm bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setUploadMode("file")}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${
                uploadMode === "file"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Unggah Berkas
            </button>
            <button
              type="button"
              onClick={() => setUploadMode("link")}
              className={`rounded-sm py-1.5 text-xs font-semibold transition-colors ${
                uploadMode === "link"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Tautan Dokumen
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tipe-bukti">Jenis Bukti</Label>
              <select
                id="tipe-bukti"
                value={tipe}
                onChange={(e) => setTipe(e.target.value)}
                className="h-10 w-full rounded-none border border-transparent border-b-input bg-muted px-2 text-sm outline-none focus:border-b-ring"
              >
                {TIPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="instrumen-bukti">Terkait Instrumen</Label>
              <select
                id="instrumen-bukti"
                value={auditItemId}
                onChange={(e) => setAuditItemId(e.target.value)}
                className="h-10 w-full rounded-none border border-transparent border-b-input bg-muted px-2 text-sm outline-none focus:border-b-ring"
              >
                <option value="">Umum (seluruh kelas)</option>
                {activeChecklist.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="nama-dokumen">Nama Dokumen (opsional)</Label>
            <Input
              id="nama-dokumen"
              value={namaDokumen}
              onChange={(e) => setNamaDokumen(e.target.value)}
              placeholder="Contoh: RPS-Pertemuan-1-16.pdf"
            />
          </div>

          {uploadMode === "file" ? (
            <div className="space-y-1.5">
              <Label htmlFor="file-bukti">Pilih Berkas (Maks. 5 MB)</Label>
              <input
                id="file-bukti"
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.txt"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="block w-full rounded-sm border border-slate-200 bg-slate-50 p-2 text-sm text-slate-700 file:mr-3 file:rounded-sm file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-slate-700"
              />
              <p className="text-[11px] text-slate-500">
                Format didukung: PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, JPG, PNG,
                TXT.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="link-bukti">URL Dokumen</Label>
              <Input
                id="link-bukti"
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="ket-bukti">Keterangan</Label>
            <textarea
              id="ket-bukti"
              rows={2}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Jelaskan isi dokumen bukti pembelajaran..."
              className="w-full rounded-none border border-transparent border-b-input bg-muted px-2 py-2 text-sm outline-none focus:border-b-ring"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onPress={() => setActiveKelas(null)}
              isDisabled={isPending}
            >
              Batal
            </Button>
            <Button type="submit" isDisabled={isPending}>
              {isPending ? "Mengunggah..." : "Simpan Bukti"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
