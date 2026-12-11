
import type { AuditData, HasilItem } from "../../../auditor/audit/audit";

export const hasilOptions = [
  {
    value: "sesuai",
    label: "Sesuai",
    description: "Memenuhi standar",
  },
  {
    value: "tidak_sesuai",
    label: "Tidak sesuai",
    description: "Tidak memenuhi standar",
  },
  {
    value: "observasi",
    label: "Observasi",
    description: "Memerlukan perhatian",
  },
  {
    value: "tidak_berlaku",
    label: "Tidak berlaku",
    description: "Tidak relevan",
  },
] as const;

export const statusAuditLabel = {
  dijadwalkan: "Dijadwalkan",
  berjalan: "Sedang berjalan",
  menunggu_review: "Menunggu review",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

export const statusTemuanLabel = {
  terbuka: "Terbuka",
  menunggu_tindakan: "Menunggu tindakan",
  dalam_perbaikan: "Dalam perbaikan",
  menunggu_verifikasi: "Menunggu verifikasi",
  ditutup: "Ditutup",
};

export function formatDate(value: Date | string | null) {
  if (!value) return "Belum ditentukan";

  const date =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00`)
      : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function getHasilLabel(hasil: HasilItem) {
  return (
    hasilOptions.find((item) => item.value === hasil)?.label ??
    "Belum dinilai"
  );
}

export function getProgress(audit: AuditData) {
  const total = audit.items.length;
  const completed = audit.items.filter(
    (item) => item.hasil !== "belum_dinilai",
  ).length;

  return {
    total,
    completed,
    percentage: total
      ? Math.round((completed / total) * 100)
      : 0,
  };
}

export function getStatusClass(status: string) {
  switch (status) {
    case "selesai":
    case "ditutup":
    case "sesuai":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";

    case "berjalan":
    case "menunggu_review":
    case "menunggu_verifikasi":
    case "observasi":
    case "menunggu_tindakan":
      return "border-amber-200 bg-amber-50 text-amber-700";

    case "dibatalkan":
    case "tidak_sesuai":
    case "mayor":
      return "border-red-200 bg-red-50 text-red-700";

    default:
      return "border-border bg-muted text-muted-foreground";
  }
}
