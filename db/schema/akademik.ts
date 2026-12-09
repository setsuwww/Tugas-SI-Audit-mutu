import { boolean, check, index, integer, pgTable, real, text, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createdAt, id, updatedAt } from "./helpers";
import { prodi, periodeAkademik, user } from "./core";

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

