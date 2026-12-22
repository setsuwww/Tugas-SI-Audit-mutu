// src/db/schema.ts
// Sistem Informasi Audit Mutu Pembelajaran — Drizzle ORM + Neon (PostgreSQL)
// Tabel auth (user, session, account, verification) mengikuti skema default Better Auth.

import { relations, sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, pgTable, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { hasilItemEnum, hasilVerifikasiEnum, kategoriInstrumenEnum, kategoriTemuanEnum, roleEnum, semesterEnum, statusAuditEnum, statusPeriodeAuditEnum, statusTemuanEnum, statusTindakanEnum, tipeBuktiEnum } from "./schema/enums";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());

export const prodi = pgTable("prodi", {
  id: id(),
  kode: text("kode").notNull().unique(),
  nama: text("nama").notNull(),
  fakultas: text("fakultas"),
  jenjang: text("jenjang"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const periodeAkademik = pgTable(
  "periode_akademik",
  {
    id: id(),
    tahun: text("tahun").notNull(), // contoh: "2026/2027"
    semester: semesterEnum("semester").notNull(),
    aktif: boolean("aktif").notNull().default(false),
    tanggalMulai: date("tanggal_mulai"),
    tanggalSelesai: date("tanggal_selesai"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("periode_akademik_uq").on(t.tahun, t.semester)],
);

export const user = pgTable(
  "user",
  {
    id: id(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    // --- kolom tambahan aplikasi ---
    role: roleEnum("role").notNull().default("mahasiswa"),
    nidnNim: text("nidn_nim").unique(), // NIDN untuk dosen/auditor, NIM untuk mahasiswa
    prodiId: text("prodi_id").references(() => prodi.id, { onDelete: "set null" }),
    angkatan: integer("angkatan"), // khusus mahasiswa
    telepon: text("telepon"),
    aktif: boolean("aktif").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("user_role_idx").on(t.role), index("user_prodi_idx").on(t.prodiId)],
);

export const session = pgTable("session",
  {
    id: id(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable("account",
  {
    id: id(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: id(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const mataKuliah = pgTable("mata_kuliah",
  {
    id: id(),
    kode: text("kode").notNull().unique(),
    nama: text("nama").notNull(),
    sks: integer("sks").notNull(),
    semesterPaket: integer("semester_paket"), // semester ke-berapa dalam kurikulum
    prodiId: text("prodi_id").notNull().references(() => prodi.id, { onDelete: "restrict" }),
    deskripsi: text("deskripsi"),
    aktif: boolean("aktif").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("mk_prodi_idx").on(t.prodiId),
    check("mk_sks_check", sql`${t.sks} > 0`),
  ],
);

// Kelas = mata kuliah yang dibuka pada satu periode akademik, diampu satu dosen.
// Objek inilah yang diaudit.
export const kelas = pgTable("kelas",
  {
    id: id(),
    mataKuliahId: text("mata_kuliah_id").notNull().references(() => mataKuliah.id, { onDelete: "cascade" }),
    periodeAkademikId: text("periode_akademik_id").notNull().references(() => periodeAkademik.id, { onDelete: "restrict" }),
    dosenId: text("dosen_id").notNull().references(() => user.id, { onDelete: "restrict" }),
    namaKelas: text("nama_kelas").notNull(), // A, B, Reguler-1, ...
    kuota: integer("kuota"),
    jadwal: text("jadwal"), // teks bebas, mis. "Senin 08.00-10.30"
    jumlahPertemuanRencana: integer("jumlah_pertemuan_rencana").notNull().default(16),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("kelas_uq").on(t.mataKuliahId, t.periodeAkademikId, t.namaKelas),
    index("kelas_dosen_idx").on(t.dosenId),
    index("kelas_periode_idx").on(t.periodeAkademikId),
  ],
);

export const pendaftaranKelas = pgTable("pendaftaran_kelas",
  {
    id: id(),
    kelasId: text("kelas_id").notNull().references(() => kelas.id, { onDelete: "cascade" }),
    mahasiswaId: text("mahasiswa_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    nilaiAkhir: real("nilai_akhir"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("pendaftaran_uq").on(t.kelasId, t.mahasiswaId),
    index("pendaftaran_mhs_idx").on(t.mahasiswaId),
  ],
);

export const standarMutu = pgTable("standar_mutu", {
  id: id(),
  kode: text("kode").notNull().unique(), // mis. "SPMI-PEMB-01"
  nama: text("nama").notNull(),
  deskripsi: text("deskripsi"),
  acuan: text("acuan"), // ISO 9001 / SN-Dikti / kebijakan kampus
  aktif: boolean("aktif").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const instrumen = pgTable("instrumen",
  {
    id: id(),
    standarId: text("standar_id").notNull().references(() => standarMutu.id, { onDelete: "cascade" }),
    kode: text("kode").notNull().unique(),
    kategori: kategoriInstrumenEnum("kategori").notNull(),
    pertanyaan: text("pertanyaan").notNull(),
    panduanBukti: text("panduan_bukti"), // bukti apa yang perlu dilihat auditor
    bobot: integer("bobot").notNull().default(1),
    wajibBukti: boolean("wajib_bukti").notNull().default(false),
    urutan: integer("urutan").notNull().default(0),
    aktif: boolean("aktif").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("instrumen_standar_idx").on(t.standarId),
    check("instrumen_bobot_check", sql`${t.bobot} > 0`),
  ],
);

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

    kodeInstrumen: text("kode_instrumen").notNull(),
    pertanyaanSnapshot: text("pertanyaan_snapshot").notNull(),
    bobotSnapshot: integer("bobot_snapshot").notNull(),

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

export const kuesioner = pgTable("kuesioner", {
  id: id(),
  periodeAuditId: text("periode_audit_id").notNull().references(() => periodeAudit.id, { onDelete: "cascade" }),
  judul: text("judul").notNull(),
  deskripsi: text("deskripsi"),
  aktif: boolean("aktif").notNull().default(true),
  dibukaPada: timestamp("dibuka_pada", { withTimezone: true }),
  ditutupPada: timestamp("ditutup_pada", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const pertanyaanKuesioner = pgTable("pertanyaan_kuesioner",
  {
    id: id(),
    kuesionerId: text("kuesioner_id").notNull().references(() => kuesioner.id, { onDelete: "cascade" }),
    teks: text("teks").notNull(),
    aspek: text("aspek"), // mis. "Penguasaan materi", "Ketepatan waktu"
    urutan: integer("urutan").notNull().default(0),
  },
  (t) => [index("pertanyaan_kuesioner_idx").on(t.kuesionerId)],
);

export const evaluasiMahasiswa = pgTable("evaluasi_mahasiswa",
  {
    id: id(),
    kuesionerId: text("kuesioner_id").notNull().references(() => kuesioner.id, { onDelete: "cascade" }),
    kelasId: text("kelas_id").notNull().references(() => kelas.id, { onDelete: "cascade" }),
    mahasiswaId: text("mahasiswa_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    komentar: text("komentar"),
    createdAt: createdAt(),
  },
  // satu mahasiswa hanya boleh mengisi satu kali per kelas per kuesioner
  (t) => [uniqueIndex("evaluasi_uq").on(t.kuesionerId, t.kelasId, t.mahasiswaId)],
);

export const jawabanEvaluasi = pgTable("jawaban_evaluasi",
  {
    id: id(),
    evaluasiId: text("evaluasi_id").notNull().references(() => evaluasiMahasiswa.id, { onDelete: "cascade" }),
    pertanyaanId: text("pertanyaan_id").notNull().references(() => pertanyaanKuesioner.id, { onDelete: "cascade" }),
    skor: integer("skor").notNull(), // skala 1-5
  },
  (t) => [
    uniqueIndex("jawaban_uq").on(t.evaluasiId, t.pertanyaanId),
    check("jawaban_skor_check", sql`${t.skor} BETWEEN 1 AND 5`),
  ],
);

export const notifikasi = pgTable("notifikasi",
  {
    id: id(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    judul: text("judul").notNull(),
    pesan: text("pesan").notNull(),
    tautan: text("tautan"),
    dibaca: boolean("dibaca").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("notifikasi_user_idx").on(t.userId, t.dibaca)],
);

export const logAktivitas = pgTable("log_aktivitas",
  {
    id: id(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    aksi: text("aksi").notNull(), // "audit.create", "temuan.update", ...
    entitas: text("entitas").notNull(), // nama tabel
    entitasId: text("entitas_id"),
    detail: jsonb("detail").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    createdAt: createdAt(),
  },
  (t) => [
    index("log_user_idx").on(t.userId),
    index("log_entitas_idx").on(t.entitas, t.entitasId),
    index("log_waktu_idx").on(t.createdAt),
  ],
);

export const prodiRelations = relations(prodi, ({ many }) => ({
  users: many(user),
  mataKuliah: many(mataKuliah),
}));

export const periodeAkademikRelations = relations(periodeAkademik, ({ many }) => ({
  kelas: many(kelas),
  periodeAudit: many(periodeAudit),
}));

export const userRelations = relations(user, ({ one, many }) => ({
  prodi: one(prodi, { fields: [user.prodiId], references: [prodi.id] }),
  kelasDiampu: many(kelas),
  pendaftaran: many(pendaftaranKelas),
  auditDilakukan: many(audit),
  notifikasi: many(notifikasi),
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const mataKuliahRelations = relations(mataKuliah, ({ one, many }) => ({
  prodi: one(prodi, { fields: [mataKuliah.prodiId], references: [prodi.id] }),
  kelas: many(kelas),
}));

export const kelasRelations = relations(kelas, ({ one, many }) => ({
  mataKuliah: one(mataKuliah, { fields: [kelas.mataKuliahId], references: [mataKuliah.id] }),
  periodeAkademik: one(periodeAkademik, {
    fields: [kelas.periodeAkademikId],
    references: [periodeAkademik.id],
  }),
  dosen: one(user, { fields: [kelas.dosenId], references: [user.id] }),
  pendaftaran: many(pendaftaranKelas),
  audits: many(audit),
  bukti: many(bukti),
  evaluasi: many(evaluasiMahasiswa),
}));

export const pendaftaranKelasRelations = relations(pendaftaranKelas, ({ one }) => ({
  kelas: one(kelas, { fields: [pendaftaranKelas.kelasId], references: [kelas.id] }),
  mahasiswa: one(user, { fields: [pendaftaranKelas.mahasiswaId], references: [user.id] }),
}));

export const standarMutuRelations = relations(standarMutu, ({ many }) => ({
  instrumen: many(instrumen),
}));

export const instrumenRelations = relations(instrumen, ({ one, many }) => ({
  standar: one(standarMutu, { fields: [instrumen.standarId], references: [standarMutu.id] }),
  auditItems: many(auditItem),
  bukti: many(bukti),
}));

export const periodeAuditRelations = relations(periodeAudit, ({ one, many }) => ({
  periodeAkademik: one(periodeAkademik, {
    fields: [periodeAudit.periodeAkademikId],
    references: [periodeAkademik.id],
  }),
  pembuat: one(user, { fields: [periodeAudit.dibuatOleh], references: [user.id] }),
  audits: many(audit),
  kuesioner: many(kuesioner),
}));

export const auditRelations = relations(audit, ({ one, many }) => ({
  periodeAudit: one(periodeAudit, {
    fields: [audit.periodeAuditId],
    references: [periodeAudit.id],
  }),
  kelas: one(kelas, { fields: [audit.kelasId], references: [kelas.id] }),
  auditor: one(user, { fields: [audit.auditorId], references: [user.id] }),
  items: many(auditItem),
  temuan: many(temuan),
}));

export const auditItemRelations = relations(auditItem, ({ one, many }) => ({
  audit: one(audit, { fields: [auditItem.auditId], references: [audit.id] }),
  instrumen: one(instrumen, { fields: [auditItem.instrumenId], references: [instrumen.id] }),
  penilai: one(user, { fields: [auditItem.dinilaiOleh], references: [user.id] }),
  bukti: many(bukti),
  temuan: many(temuan),
}));

export const buktiRelations = relations(bukti, ({ one }) => ({
  kelas: one(kelas, { fields: [bukti.kelasId], references: [kelas.id] }),
  instrumen: one(instrumen, { fields: [bukti.instrumenId], references: [instrumen.id] }),
  auditItem: one(auditItem, { fields: [bukti.auditItemId], references: [auditItem.id] }),
  tindakan: one(tindakanKorektif, { fields: [bukti.tindakanId], references: [tindakanKorektif.id] }),
  pengunggah: one(user, { fields: [bukti.diunggahOleh], references: [user.id] }),
}));

export const temuanRelations = relations(temuan, ({ one, many }) => ({
  audit: one(audit, { fields: [temuan.auditId], references: [audit.id] }),
  auditItem: one(auditItem, { fields: [temuan.auditItemId], references: [auditItem.id] }),
  pembuat: one(user, { fields: [temuan.dibuatOleh], references: [user.id] }),
  tindakan: many(tindakanKorektif),
}));

export const tindakanKorektifRelations = relations(tindakanKorektif, ({ one, many }) => ({
  temuan: one(temuan, { fields: [tindakanKorektif.temuanId], references: [temuan.id] }),
  penanggungJawab: one(user, {
    fields: [tindakanKorektif.penanggungJawabId],
    references: [user.id],
  }),
  buktiPerbaikan: many(bukti),
  verifikasi: many(verifikasi),
}));

export const verifikasiRelations = relations(verifikasi, ({ one }) => ({
  tindakan: one(tindakanKorektif, {
    fields: [verifikasi.tindakanId],
    references: [tindakanKorektif.id],
  }),
  verifikator: one(user, { fields: [verifikasi.verifikatorId], references: [user.id] }),
}));

export const kuesionerRelations = relations(kuesioner, ({ one, many }) => ({
  periodeAudit: one(periodeAudit, {
    fields: [kuesioner.periodeAuditId],
    references: [periodeAudit.id],
  }),
  pertanyaan: many(pertanyaanKuesioner),
  evaluasi: many(evaluasiMahasiswa),
}));

export const pertanyaanKuesionerRelations = relations(pertanyaanKuesioner, ({ one, many }) => ({
  kuesioner: one(kuesioner, {
    fields: [pertanyaanKuesioner.kuesionerId],
    references: [kuesioner.id],
  }),
  jawaban: many(jawabanEvaluasi),
}));

export const evaluasiMahasiswaRelations = relations(evaluasiMahasiswa, ({ one, many }) => ({
  kuesioner: one(kuesioner, {
    fields: [evaluasiMahasiswa.kuesionerId],
    references: [kuesioner.id],
  }),
  kelas: one(kelas, { fields: [evaluasiMahasiswa.kelasId], references: [kelas.id] }),
  mahasiswa: one(user, { fields: [evaluasiMahasiswa.mahasiswaId], references: [user.id] }),
  jawaban: many(jawabanEvaluasi),
}));

export const jawabanEvaluasiRelations = relations(jawabanEvaluasi, ({ one }) => ({
  evaluasi: one(evaluasiMahasiswa, {
    fields: [jawabanEvaluasi.evaluasiId],
    references: [evaluasiMahasiswa.id],
  }),
  pertanyaan: one(pertanyaanKuesioner, {
    fields: [jawabanEvaluasi.pertanyaanId],
    references: [pertanyaanKuesioner.id],
  }),
}));

export const notifikasiRelations = relations(notifikasi, ({ one }) => ({
  user: one(user, { fields: [notifikasi.userId], references: [user.id] }),
}));

export const logAktivitasRelations = relations(logAktivitas, ({ one }) => ({
  user: one(user, { fields: [logAktivitas.userId], references: [user.id] }),
}));

export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;
export type Role = (typeof roleEnum.enumValues)[number];
export type Prodi = typeof prodi.$inferSelect;
export type MataKuliah = typeof mataKuliah.$inferSelect;
export type Kelas = typeof kelas.$inferSelect;
export type Audit = typeof audit.$inferSelect;
export type AuditItem = typeof auditItem.$inferSelect;
export type Temuan = typeof temuan.$inferSelect;
export type TindakanKorektif = typeof tindakanKorektif.$inferSelect;
export type Verifikasi = typeof verifikasi.$inferSelect;
export type Bukti = typeof bukti.$inferSelect;
export type Instrumen = typeof instrumen.$inferSelect;
export type StandarMutu = typeof standarMutu.$inferSelect;
export type Notifikasi = typeof notifikasi.$inferSelect;
