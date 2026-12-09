import { pgEnum } from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", [
  "admin", "auditor", "dosen", "mahasiswa", "pimpinan",
]);

export const semesterEnum = pgEnum("semester_tipe", ["ganjil", "genap"]);

export const statusPeriodeAuditEnum = pgEnum("status_periode_audit", [
  "draft", "berjalan", "selesai", "ditutup",
]);

export const statusAuditEnum = pgEnum("status_audit", [
  "dijadwalkan", "berjalan", "menunggu_review", "selesai", "dibatalkan",
]);

export const hasilItemEnum = pgEnum("hasil_item", [
  "belum_dinilai", "sesuai", "tidak_sesuai", "observasi", "tidak_berlaku",
]);

export const kategoriInstrumenEnum = pgEnum("kategori_instrumen", [
  "rps", "pelaksanaan", "kehadiran", "penilaian", "evaluasi", "lainnya",
]);

export const kategoriTemuanEnum = pgEnum("kategori_temuan", [
  "mayor", "minor", "observasi",
]);

export const statusTemuanEnum = pgEnum("status_temuan", [
  "terbuka", "menunggu_tindakan", "dalam_perbaikan", "menunggu_verifikasi", "ditutup",
]);

export const statusTindakanEnum = pgEnum("status_tindakan", [
  "draft", "diajukan", "disetujui", "dikerjakan", "selesai", "ditolak",
]);

export const hasilVerifikasiEnum = pgEnum("hasil_verifikasi", [
  "efektif", "belum_efektif",
]);

export const tipeBuktiEnum = pgEnum("tipe_bukti", [
  "rps", "absensi", "nilai", "materi", "soal_ujian", "berita_acara", "bukti_perbaikan", "lainnya",
]);

