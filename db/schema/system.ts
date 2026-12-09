import { boolean, index, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, id } from "./helpers";
import { user } from "./core";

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

