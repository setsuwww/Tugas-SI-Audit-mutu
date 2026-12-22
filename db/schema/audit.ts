import { boolean, check, date, index, integer, jsonb, pgTable, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createdAt, id, updatedAt } from "./helpers";
import { statusPeriodeAuditEnum, statusAuditEnum, hasilItemEnum, kategoriTemuanEnum, statusTemuanEnum, statusTindakanEnum, hasilVerifikasiEnum, tipeBuktiEnum } from "./enums";
import { user, periodeAkademik } from "./core";
import { kelas } from "./akademik";
import { instrumen } from "./mutu";

export const periodeAudit = pgTable("periode_audit", {
  id: id(),
  nama: text("nama").notNull(), // "AMI Genap 2026/2027"
  periodeAkademikId: text("periode_akademik_id").notNull().references(() => periodeAkademik.id, { onDelete: "restrict" }),
  tanggalMulai: date("tanggal_mulai").notNull(),
  tanggalSelesai: date("tanggal_selesai").notNull(),
  batasTindakanKorektifHari: integer("batas_tindakan_korektif_hari").notNull().default(14), // dipakai untuk menghitung tenggat otomatis
  status: statusPeriodeAuditEnum("status").notNull().default("draft"),
  catatan: text("catatan"),
  dibuatOleh: text("dibuat_oleh").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const audit = pgTable("audit",
  {
    id: id(),
    periodeAuditId: text("periode_audit_id").notNull().references(() => periodeAudit.id, { onDelete: "cascade" }),
    kelasId: text("kelas_id").notNull().references(() => kelas.id, { onDelete: "cascade" }),
    auditorId: text("auditor_id").notNull().references(() => user.id, { onDelete: "restrict" }),
    tanggalAudit: date("tanggal_audit"),
    status: statusAuditEnum("status").notNull().default("dijadwalkan"),
    skor: real("skor"), // 0-100, dihitung otomatis dari bobot item
    kesimpulan: text("kesimpulan"),
    selesaiPada: timestamp("selesai_pada", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("audit_uq").on(t.periodeAuditId, t.kelasId),
    index("audit_auditor_idx").on(t.auditorId),
    index("audit_status_idx").on(t.status),
    check("audit_skor_check", sql`${t.skor} IS NULL OR (${t.skor} >= 0 AND ${t.skor} <= 100)`),
    // CATATAN: aturan "auditor tidak boleh mengaudit kelas yang ia ajar"
    // melibatkan tabel lain, jadi dicek di lapisan aplikasi (lib/permissions.ts).
  ],
);

export const auditItem = pgTable("audit_item",
  {
    id: id(),
    auditId: text("audit_id").notNull().references(() => audit.id, { onDelete: "cascade" }),
    instrumenId: text("instrumen_id").notNull().references(() => instrumen.id, { onDelete: "restrict" }),
    hasil: hasilItemEnum("hasil").notNull().default("belum_dinilai"),
    catatan: text("catatan"),
    dinilaiOleh: text("dinilai_oleh").references(() => user.id, { onDelete: "set null" }),
    dinilaiPada: timestamp("dinilai_pada", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("audit_item_uq").on(t.auditId, t.instrumenId),
    index("audit_item_hasil_idx").on(t.hasil),
  ],
);

// Bukti diunggah dosen (per kelas) atau auditor (per item). File disimpan di
// Vercel Blob / UploadThing; di sini hanya metadata + URL.
export const bukti = pgTable("bukti",
  {
    id: id(),
    kelasId: text("kelas_id").notNull().references(() => kelas.id, { onDelete: "cascade" }),
    instrumenId: text("instrumen_id").references(() => instrumen.id, { onDelete: "set null" }),
    auditItemId: text("audit_item_id").references(() => auditItem.id, { onDelete: "set null" }),
    tindakanId: text("tindakan_id").references(() => tindakanKorektif.id, { onDelete: "set null" }),
    kategoriBukti: text("kategori_bukti").notNull().default("pembelajaran"),
    tipe: tipeBuktiEnum("tipe").notNull().default("lainnya"),
    namaFile: text("nama_file").notNull(),
    url: text("url").notNull(),
    isExternalLink: boolean("is_external_link").notNull().default(false),
    mimeType: text("mime_type"),
    ukuranByte: integer("ukuran_byte"),
    keterangan: text("keterangan"),
    diunggahOleh: text("diunggah_oleh").notNull().references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("bukti_kelas_idx").on(t.kelasId),
    index("bukti_item_idx").on(t.auditItemId),
    index("bukti_tindakan_idx").on(t.tindakanId),
  ],
);

export const temuan = pgTable("temuan",
  {
    id: id(),
    kode: text("kode").notNull().unique(), // mis. TMN-2026-0001 (dibuat otomatis)
    auditId: text("audit_id").notNull().references(() => audit.id, { onDelete: "cascade" }),
    auditItemId: text("audit_item_id").references(() => auditItem.id, { onDelete: "set null" }),
    kategori: kategoriTemuanEnum("kategori").notNull(),
    deskripsi: text("deskripsi").notNull(),
    akibat: text("akibat"),
    rekomendasi: text("rekomendasi"),
    status: statusTemuanEnum("status").notNull().default("terbuka"),
    tenggat: date("tenggat"), // otomatis dari periode_audit.batas_tindakan_korektif_hari
    dibuatOleh: text("dibuat_oleh").notNull().references(() => user.id, { onDelete: "restrict" }),
    ditutupPada: timestamp("ditutup_pada", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("temuan_audit_idx").on(t.auditId),
    index("temuan_status_idx").on(t.status),
    index("temuan_kategori_idx").on(t.kategori),
  ],
);

export const tindakanKorektif = pgTable("tindakan_korektif",
  {
    id: id(),
    temuanId: text("temuan_id").notNull().references(() => temuan.id, { onDelete: "cascade" }),
    akarMasalah: text("akar_masalah").notNull(),
    koreksi: text("koreksi"),
    tindakanPencegahan: text("tindakan_pencegahan"),
    catatanPelaksanaan: text("catatan_pelaksanaan"),
    penanggungJawabId: text("penanggung_jawab_id").notNull().references(() => user.id, { onDelete: "restrict" }),
    batasWaktu: date("batas_waktu").notNull(),
    status: statusTindakanEnum("status").notNull().default("draft"),
    catatanPersetujuan: text("catatan_persetujuan"),
    riwayatJson: jsonb("riwayat_json").$type<Array<{
      id: string;
      waktu: string;
      aktor: string;
      peran: string;
      aksi: string;
      statusBaru: string;
      catatan: string;
    }>>().notNull().default([]),
    diajukanPada: timestamp("diajukan_pada", { withTimezone: true }),
    selesaiPada: timestamp("selesai_pada", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("tindakan_temuan_idx").on(t.temuanId),
    index("tindakan_pj_idx").on(t.penanggungJawabId),
    index("tindakan_status_idx").on(t.status),
  ],
);

export const verifikasi = pgTable("verifikasi",
  {
    id: id(),
    tindakanId: text("tindakan_id").notNull().references(() => tindakanKorektif.id, { onDelete: "cascade" }),
    verifikatorId: text("verifikator_id").notNull().references(() => user.id, { onDelete: "restrict" }),
    hasil: hasilVerifikasiEnum("hasil").notNull(),
    catatan: text("catatan"),
    createdAt: createdAt(),
  },
  (t) => [index("verifikasi_tindakan_idx").on(t.tindakanId)],
);
