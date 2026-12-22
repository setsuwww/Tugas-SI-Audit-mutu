-- SIPMI Complete Sync Migration
-- Menambahkan kolom untuk fitur Bukti Pembelajaran, Bukti Perbaikan, Pelaksanaan Tindakan Korektif, dan Riwayat

ALTER TABLE "bukti"
  ADD COLUMN IF NOT EXISTS "kategori_bukti" text NOT NULL DEFAULT 'pembelajaran';
--> statement-breakpoint
ALTER TABLE "bukti"
  ADD COLUMN IF NOT EXISTS "is_external_link" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE "bukti"
  ADD COLUMN IF NOT EXISTS "tindakan_id" text;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bukti_tindakan_id_tindakan_korektif_id_fk'
  ) THEN
    ALTER TABLE "bukti"
      ADD CONSTRAINT "bukti_tindakan_id_tindakan_korektif_id_fk"
      FOREIGN KEY ("tindakan_id") REFERENCES "public"."tindakan_korektif"("id")
      ON DELETE set null ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bukti_tindakan_idx" ON "bukti" USING btree ("tindakan_id");
--> statement-breakpoint
ALTER TABLE "tindakan_korektif"
  ADD COLUMN IF NOT EXISTS "catatan_pelaksanaan" text;
--> statement-breakpoint
ALTER TABLE "tindakan_korektif"
  ADD COLUMN IF NOT EXISTS "riwayat_json" jsonb NOT NULL DEFAULT '[]'::jsonb;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bukti_kategori_check'
  ) THEN
    ALTER TABLE "bukti"
      ADD CONSTRAINT "bukti_kategori_check"
      CHECK ("kategori_bukti" IN ('pembelajaran', 'perbaikan'));
  END IF;
END $$;
