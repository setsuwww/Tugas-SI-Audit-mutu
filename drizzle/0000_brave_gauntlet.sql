CREATE TYPE "public"."hasil_item" AS ENUM('belum_dinilai', 'sesuai', 'tidak_sesuai', 'observasi', 'tidak_berlaku');--> statement-breakpoint
CREATE TYPE "public"."hasil_verifikasi" AS ENUM('efektif', 'belum_efektif');--> statement-breakpoint
CREATE TYPE "public"."kategori_instrumen" AS ENUM('rps', 'pelaksanaan', 'kehadiran', 'penilaian', 'evaluasi', 'lainnya');--> statement-breakpoint
CREATE TYPE "public"."kategori_temuan" AS ENUM('mayor', 'minor', 'observasi');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('admin', 'auditor', 'dosen', 'mahasiswa', 'pimpinan');--> statement-breakpoint
CREATE TYPE "public"."semester_tipe" AS ENUM('ganjil', 'genap');--> statement-breakpoint
CREATE TYPE "public"."status_audit" AS ENUM('dijadwalkan', 'berjalan', 'menunggu_review', 'selesai', 'dibatalkan');--> statement-breakpoint
CREATE TYPE "public"."status_periode_audit" AS ENUM('draft', 'berjalan', 'selesai', 'ditutup');--> statement-breakpoint
CREATE TYPE "public"."status_temuan" AS ENUM('terbuka', 'menunggu_tindakan', 'dalam_perbaikan', 'menunggu_verifikasi', 'ditutup');--> statement-breakpoint
CREATE TYPE "public"."status_tindakan" AS ENUM('draft', 'diajukan', 'disetujui', 'dikerjakan', 'selesai', 'ditolak');--> statement-breakpoint
CREATE TYPE "public"."tipe_bukti" AS ENUM('rps', 'absensi', 'nilai', 'materi', 'soal_ujian', 'berita_acara', 'bukti_perbaikan', 'lainnya');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "periode_akademik" (
	"id" text PRIMARY KEY NOT NULL,
	"tahun" text NOT NULL,
	"semester" "semester_tipe" NOT NULL,
	"aktif" boolean DEFAULT false NOT NULL,
	"tanggal_mulai" date,
	"tanggal_selesai" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prodi" (
	"id" text PRIMARY KEY NOT NULL,
	"kode" text NOT NULL,
	"nama" text NOT NULL,
	"fakultas" text,
	"jenjang" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "prodi_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "role" DEFAULT 'mahasiswa' NOT NULL,
	"nidn_nim" text,
	"prodi_id" text,
	"angkatan" integer,
	"telepon" text,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_nidn_nim_unique" UNIQUE("nidn_nim")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kelas" (
	"id" text PRIMARY KEY NOT NULL,
	"mata_kuliah_id" text NOT NULL,
	"periode_akademik_id" text NOT NULL,
	"dosen_id" text NOT NULL,
	"nama_kelas" text NOT NULL,
	"kuota" integer,
	"jadwal" text,
	"jumlah_pertemuan_rencana" integer DEFAULT 16 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mata_kuliah" (
	"id" text PRIMARY KEY NOT NULL,
	"kode" text NOT NULL,
	"nama" text NOT NULL,
	"sks" integer NOT NULL,
	"semester_paket" integer,
	"prodi_id" text NOT NULL,
	"deskripsi" text,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mata_kuliah_kode_unique" UNIQUE("kode"),
	CONSTRAINT "mk_sks_check" CHECK ("mata_kuliah"."sks" > 0)
);
--> statement-breakpoint
CREATE TABLE "pendaftaran_kelas" (
	"id" text PRIMARY KEY NOT NULL,
	"kelas_id" text NOT NULL,
	"mahasiswa_id" text NOT NULL,
	"nilai_akhir" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "instrumen" (
	"id" text PRIMARY KEY NOT NULL,
	"standar_id" text NOT NULL,
	"kode" text NOT NULL,
	"kategori" "kategori_instrumen" NOT NULL,
	"pertanyaan" text NOT NULL,
	"panduan_bukti" text,
	"bobot" integer DEFAULT 1 NOT NULL,
	"wajib_bukti" boolean DEFAULT false NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "instrumen_kode_unique" UNIQUE("kode"),
	CONSTRAINT "instrumen_bobot_check" CHECK ("instrumen"."bobot" > 0)
);
--> statement-breakpoint
CREATE TABLE "standar_mutu" (
	"id" text PRIMARY KEY NOT NULL,
	"kode" text NOT NULL,
	"nama" text NOT NULL,
	"deskripsi" text,
	"acuan" text,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "standar_mutu_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "audit" (
	"id" text PRIMARY KEY NOT NULL,
	"periode_audit_id" text NOT NULL,
	"kelas_id" text NOT NULL,
	"auditor_id" text NOT NULL,
	"tanggal_audit" date,
	"status" "status_audit" DEFAULT 'dijadwalkan' NOT NULL,
	"skor" real,
	"kesimpulan" text,
	"selesai_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_skor_check" CHECK ("audit"."skor" IS NULL OR ("audit"."skor" >= 0 AND "audit"."skor" <= 100))
);
--> statement-breakpoint
CREATE TABLE "audit_item" (
	"id" text PRIMARY KEY NOT NULL,
	"audit_id" text NOT NULL,
	"instrumen_id" text NOT NULL,
	"hasil" "hasil_item" DEFAULT 'belum_dinilai' NOT NULL,
	"catatan" text,
	"dinilai_oleh" text,
	"dinilai_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bukti" (
	"id" text PRIMARY KEY NOT NULL,
	"kelas_id" text NOT NULL,
	"instrumen_id" text,
	"audit_item_id" text,
	"tipe" "tipe_bukti" DEFAULT 'lainnya' NOT NULL,
	"nama_file" text NOT NULL,
	"url" text NOT NULL,
	"mime_type" text,
	"ukuran_byte" integer,
	"keterangan" text,
	"diunggah_oleh" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "periode_audit" (
	"id" text PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"periode_akademik_id" text NOT NULL,
	"tanggal_mulai" date NOT NULL,
	"tanggal_selesai" date NOT NULL,
	"batas_tindakan_korektif_hari" integer DEFAULT 14 NOT NULL,
	"status" "status_periode_audit" DEFAULT 'draft' NOT NULL,
	"catatan" text,
	"dibuat_oleh" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "temuan" (
	"id" text PRIMARY KEY NOT NULL,
	"kode" text NOT NULL,
	"audit_id" text NOT NULL,
	"audit_item_id" text,
	"kategori" "kategori_temuan" NOT NULL,
	"deskripsi" text NOT NULL,
	"akibat" text,
	"rekomendasi" text,
	"status" "status_temuan" DEFAULT 'terbuka' NOT NULL,
	"tenggat" date,
	"dibuat_oleh" text NOT NULL,
	"ditutup_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "temuan_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "tindakan_korektif" (
	"id" text PRIMARY KEY NOT NULL,
	"temuan_id" text NOT NULL,
	"akar_masalah" text NOT NULL,
	"koreksi" text,
	"tindakan_pencegahan" text,
	"penanggung_jawab_id" text NOT NULL,
	"batas_waktu" date NOT NULL,
	"status" "status_tindakan" DEFAULT 'draft' NOT NULL,
	"catatan_persetujuan" text,
	"diajukan_pada" timestamp with time zone,
	"selesai_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verifikasi" (
	"id" text PRIMARY KEY NOT NULL,
	"tindakan_id" text NOT NULL,
	"verifikator_id" text NOT NULL,
	"hasil" "hasil_verifikasi" NOT NULL,
	"catatan" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluasi_mahasiswa" (
	"id" text PRIMARY KEY NOT NULL,
	"kuesioner_id" text NOT NULL,
	"kelas_id" text NOT NULL,
	"mahasiswa_id" text NOT NULL,
	"komentar" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jawaban_evaluasi" (
	"id" text PRIMARY KEY NOT NULL,
	"evaluasi_id" text NOT NULL,
	"pertanyaan_id" text NOT NULL,
	"skor" integer NOT NULL,
	CONSTRAINT "jawaban_skor_check" CHECK ("jawaban_evaluasi"."skor" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "kuesioner" (
	"id" text PRIMARY KEY NOT NULL,
	"periode_audit_id" text NOT NULL,
	"judul" text NOT NULL,
	"deskripsi" text,
	"aktif" boolean DEFAULT true NOT NULL,
	"dibuka_pada" timestamp with time zone,
	"ditutup_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pertanyaan_kuesioner" (
	"id" text PRIMARY KEY NOT NULL,
	"kuesioner_id" text NOT NULL,
	"teks" text NOT NULL,
	"aspek" text,
	"urutan" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "log_aktivitas" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"aksi" text NOT NULL,
	"entitas" text NOT NULL,
	"entitas_id" text,
	"detail" jsonb,
	"ip_address" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifikasi" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"judul" text NOT NULL,
	"pesan" text NOT NULL,
	"tautan" text,
	"dibaca" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_prodi_id_prodi_id_fk" FOREIGN KEY ("prodi_id") REFERENCES "public"."prodi"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_mata_kuliah_id_mata_kuliah_id_fk" FOREIGN KEY ("mata_kuliah_id") REFERENCES "public"."mata_kuliah"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_periode_akademik_id_periode_akademik_id_fk" FOREIGN KEY ("periode_akademik_id") REFERENCES "public"."periode_akademik"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_dosen_id_user_id_fk" FOREIGN KEY ("dosen_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mata_kuliah" ADD CONSTRAINT "mata_kuliah_prodi_id_prodi_id_fk" FOREIGN KEY ("prodi_id") REFERENCES "public"."prodi"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pendaftaran_kelas" ADD CONSTRAINT "pendaftaran_kelas_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pendaftaran_kelas" ADD CONSTRAINT "pendaftaran_kelas_mahasiswa_id_user_id_fk" FOREIGN KEY ("mahasiswa_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instrumen" ADD CONSTRAINT "instrumen_standar_id_standar_mutu_id_fk" FOREIGN KEY ("standar_id") REFERENCES "public"."standar_mutu"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit" ADD CONSTRAINT "audit_periode_audit_id_periode_audit_id_fk" FOREIGN KEY ("periode_audit_id") REFERENCES "public"."periode_audit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit" ADD CONSTRAINT "audit_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit" ADD CONSTRAINT "audit_auditor_id_user_id_fk" FOREIGN KEY ("auditor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_item" ADD CONSTRAINT "audit_item_audit_id_audit_id_fk" FOREIGN KEY ("audit_id") REFERENCES "public"."audit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_item" ADD CONSTRAINT "audit_item_instrumen_id_instrumen_id_fk" FOREIGN KEY ("instrumen_id") REFERENCES "public"."instrumen"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_item" ADD CONSTRAINT "audit_item_dinilai_oleh_user_id_fk" FOREIGN KEY ("dinilai_oleh") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bukti" ADD CONSTRAINT "bukti_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bukti" ADD CONSTRAINT "bukti_instrumen_id_instrumen_id_fk" FOREIGN KEY ("instrumen_id") REFERENCES "public"."instrumen"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bukti" ADD CONSTRAINT "bukti_audit_item_id_audit_item_id_fk" FOREIGN KEY ("audit_item_id") REFERENCES "public"."audit_item"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bukti" ADD CONSTRAINT "bukti_diunggah_oleh_user_id_fk" FOREIGN KEY ("diunggah_oleh") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "periode_audit" ADD CONSTRAINT "periode_audit_periode_akademik_id_periode_akademik_id_fk" FOREIGN KEY ("periode_akademik_id") REFERENCES "public"."periode_akademik"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "periode_audit" ADD CONSTRAINT "periode_audit_dibuat_oleh_user_id_fk" FOREIGN KEY ("dibuat_oleh") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temuan" ADD CONSTRAINT "temuan_audit_id_audit_id_fk" FOREIGN KEY ("audit_id") REFERENCES "public"."audit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temuan" ADD CONSTRAINT "temuan_audit_item_id_audit_item_id_fk" FOREIGN KEY ("audit_item_id") REFERENCES "public"."audit_item"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temuan" ADD CONSTRAINT "temuan_dibuat_oleh_user_id_fk" FOREIGN KEY ("dibuat_oleh") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tindakan_korektif" ADD CONSTRAINT "tindakan_korektif_temuan_id_temuan_id_fk" FOREIGN KEY ("temuan_id") REFERENCES "public"."temuan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tindakan_korektif" ADD CONSTRAINT "tindakan_korektif_penanggung_jawab_id_user_id_fk" FOREIGN KEY ("penanggung_jawab_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verifikasi" ADD CONSTRAINT "verifikasi_tindakan_id_tindakan_korektif_id_fk" FOREIGN KEY ("tindakan_id") REFERENCES "public"."tindakan_korektif"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verifikasi" ADD CONSTRAINT "verifikasi_verifikator_id_user_id_fk" FOREIGN KEY ("verifikator_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluasi_mahasiswa" ADD CONSTRAINT "evaluasi_mahasiswa_kuesioner_id_kuesioner_id_fk" FOREIGN KEY ("kuesioner_id") REFERENCES "public"."kuesioner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluasi_mahasiswa" ADD CONSTRAINT "evaluasi_mahasiswa_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluasi_mahasiswa" ADD CONSTRAINT "evaluasi_mahasiswa_mahasiswa_id_user_id_fk" FOREIGN KEY ("mahasiswa_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jawaban_evaluasi" ADD CONSTRAINT "jawaban_evaluasi_evaluasi_id_evaluasi_mahasiswa_id_fk" FOREIGN KEY ("evaluasi_id") REFERENCES "public"."evaluasi_mahasiswa"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jawaban_evaluasi" ADD CONSTRAINT "jawaban_evaluasi_pertanyaan_id_pertanyaan_kuesioner_id_fk" FOREIGN KEY ("pertanyaan_id") REFERENCES "public"."pertanyaan_kuesioner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kuesioner" ADD CONSTRAINT "kuesioner_periode_audit_id_periode_audit_id_fk" FOREIGN KEY ("periode_audit_id") REFERENCES "public"."periode_audit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pertanyaan_kuesioner" ADD CONSTRAINT "pertanyaan_kuesioner_kuesioner_id_kuesioner_id_fk" FOREIGN KEY ("kuesioner_id") REFERENCES "public"."kuesioner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "log_aktivitas" ADD CONSTRAINT "log_aktivitas_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "periode_akademik_uq" ON "periode_akademik" USING btree ("tahun","semester");--> statement-breakpoint
CREATE INDEX "session_user_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_role_idx" ON "user" USING btree ("role");--> statement-breakpoint
CREATE INDEX "user_prodi_idx" ON "user" USING btree ("prodi_id");--> statement-breakpoint
CREATE UNIQUE INDEX "kelas_uq" ON "kelas" USING btree ("mata_kuliah_id","periode_akademik_id","nama_kelas");--> statement-breakpoint
CREATE INDEX "kelas_dosen_idx" ON "kelas" USING btree ("dosen_id");--> statement-breakpoint
CREATE INDEX "kelas_periode_idx" ON "kelas" USING btree ("periode_akademik_id");--> statement-breakpoint
CREATE INDEX "mk_prodi_idx" ON "mata_kuliah" USING btree ("prodi_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pendaftaran_uq" ON "pendaftaran_kelas" USING btree ("kelas_id","mahasiswa_id");--> statement-breakpoint
CREATE INDEX "pendaftaran_mhs_idx" ON "pendaftaran_kelas" USING btree ("mahasiswa_id");--> statement-breakpoint
CREATE INDEX "instrumen_standar_idx" ON "instrumen" USING btree ("standar_id");--> statement-breakpoint
CREATE UNIQUE INDEX "audit_uq" ON "audit" USING btree ("periode_audit_id","kelas_id");--> statement-breakpoint
CREATE INDEX "audit_auditor_idx" ON "audit" USING btree ("auditor_id");--> statement-breakpoint
CREATE INDEX "audit_status_idx" ON "audit" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "audit_item_uq" ON "audit_item" USING btree ("audit_id","instrumen_id");--> statement-breakpoint
CREATE INDEX "audit_item_hasil_idx" ON "audit_item" USING btree ("hasil");--> statement-breakpoint
CREATE INDEX "bukti_kelas_idx" ON "bukti" USING btree ("kelas_id");--> statement-breakpoint
CREATE INDEX "bukti_item_idx" ON "bukti" USING btree ("audit_item_id");--> statement-breakpoint
CREATE INDEX "temuan_audit_idx" ON "temuan" USING btree ("audit_id");--> statement-breakpoint
CREATE INDEX "temuan_status_idx" ON "temuan" USING btree ("status");--> statement-breakpoint
CREATE INDEX "temuan_kategori_idx" ON "temuan" USING btree ("kategori");--> statement-breakpoint
CREATE INDEX "tindakan_temuan_idx" ON "tindakan_korektif" USING btree ("temuan_id");--> statement-breakpoint
CREATE INDEX "tindakan_pj_idx" ON "tindakan_korektif" USING btree ("penanggung_jawab_id");--> statement-breakpoint
CREATE INDEX "tindakan_status_idx" ON "tindakan_korektif" USING btree ("status");--> statement-breakpoint
CREATE INDEX "verifikasi_tindakan_idx" ON "verifikasi" USING btree ("tindakan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "evaluasi_uq" ON "evaluasi_mahasiswa" USING btree ("kuesioner_id","kelas_id","mahasiswa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "jawaban_uq" ON "jawaban_evaluasi" USING btree ("evaluasi_id","pertanyaan_id");--> statement-breakpoint
CREATE INDEX "pertanyaan_kuesioner_idx" ON "pertanyaan_kuesioner" USING btree ("kuesioner_id");--> statement-breakpoint
CREATE INDEX "log_user_idx" ON "log_aktivitas" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "log_entitas_idx" ON "log_aktivitas" USING btree ("entitas","entitas_id");--> statement-breakpoint
CREATE INDEX "log_waktu_idx" ON "log_aktivitas" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "notifikasi_user_idx" ON "notifikasi" USING btree ("user_id","dibaca");