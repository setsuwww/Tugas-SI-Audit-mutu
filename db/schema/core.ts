import { boolean, date, index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createdAt, id, updatedAt } from "./helpers";
import { roleEnum, semesterEnum } from "./enums";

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
