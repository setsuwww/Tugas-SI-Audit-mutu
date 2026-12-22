import type {
  HasilChecklist,
  HasilVerifikasi,
  KategoriTemuan,
  StatusAudit,
  StatusTemuan,
  StatusTindakan,
  TipeBukti,
} from "./local-store";

export const TIPE_BUKTI_LABELS: Record<TipeBukti, string> = {
  rps: "RPS",
  absensi: "Absensi",
  nilai: "Daftar Nilai",
  materi: "Materi Pembelajaran",
  soal_ujian: "Soal Ujian",
  berita_acara: "Berita Acara",
  bukti_perbaikan: "Bukti Perbaikan",
  lainnya: "Lainnya",
};

export const STATUS_AUDIT_LABELS: Record<StatusAudit, string> = {
  dijadwalkan: "Dijadwalkan",
  berjalan: "Sedang Berjalan",
  menunggu_review: "Menunggu Review",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

export const HASIL_CHECKLIST_LABELS: Record<HasilChecklist, string> = {
  belum_dinilai: "Belum Dinilai",
  sesuai: "Sesuai",
  tidak_sesuai: "Tidak Sesuai",
  observasi: "Observasi",
  tidak_berlaku: "Tidak Berlaku",
};

export const KATEGORI_TEMUAN_LABELS: Record<KategoriTemuan, string> = {
  mayor: "Mayor",
  minor: "Minor",
  observasi: "Observasi",
};

export const STATUS_TEMUAN_LABELS: Record<StatusTemuan, string> = {
  terbuka: "Terbuka",
  menunggu_tindakan: "Menunggu Tindakan",
  dalam_perbaikan: "Dalam Perbaikan",
  menunggu_verifikasi: "Menunggu Verifikasi",
  ditutup: "Ditutup",
};

export const STATUS_TINDAKAN_LABELS: Record<StatusTindakan, string> = {
  draft: "Draft",
  diajukan: "Diajukan",
  disetujui: "Disetujui",
  dikerjakan: "Dikerjakan",
  selesai: "Menunggu Verifikasi",
  ditolak: "Ditolak",
};

export const HASIL_VERIFIKASI_LABELS: Record<HasilVerifikasi, string> = {
  efektif: "Efektif",
  belum_efektif: "Belum Efektif",
};

export function getStatusBadgeClass(status: string): string {
  if (["selesai", "ditutup", "sesuai", "efektif", "disetujui"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (
    [
      "berjalan",
      "dikerjakan",
      "dalam_perbaikan",
      "diajukan",
      "menunggu_review",
      "menunggu_verifikasi",
      "menunggu_tindakan",
      "observasi",
    ].includes(status)
  ) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (
    ["tidak_sesuai", "ditolak", "belum_efektif", "dibatalkan", "mayor"].includes(
      status,
    )
  ) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (["terbuka", "minor"].includes(status)) {
    return "border-orange-200 bg-orange-50 text-orange-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

export function formatTanggalIndo(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatWaktuIndo(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatUkuranFile(bytes: number): string {
  if (!bytes || bytes <= 0) return "Tautan eksternal";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isOverdue(
  dateStr: string | null | undefined,
  closed = false,
): boolean {
  if (!dateStr || closed) return false;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return false;
  target.setHours(23, 59, 59, 999);
  return target.getTime() < Date.now();
}
