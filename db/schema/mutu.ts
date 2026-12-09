import { boolean, check, index, integer, pgTable, text } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createdAt, id, updatedAt } from "./helpers";
import { kategoriInstrumenEnum } from "./enums";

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

