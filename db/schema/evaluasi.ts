import { boolean, check, index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createdAt, id, updatedAt } from "./helpers";
import { user } from "./core";
import { kelas } from "./akademik";
import { periodeAudit } from "./audit";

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
