
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  audit,
  bukti,
  kelas,
  mataKuliah,
  pendaftaranKelas,
  periodeAkademik,
  user,
} from "@/db/schema";

const schema = z.object({
  mataKuliahId: z.string().min(1),
  periodeAkademikId: z.string().min(1),
  dosenId: z.string().min(1),
  namaKelas: z.string().trim().min(1).max(50),
  kuota: z.coerce.number().int().positive().nullable(),
  jadwal: z.string().trim().max(200).nullable(),
  jumlahPertemuanRencana: z.coerce.number().int().min(1).max(50),
});

type Result = {
  success: boolean;
  message: string;
};

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user || session.user.role !== "admin") {
    throw new Error("Akses ditolak.");
  }
}

function dbError(error: unknown): Result {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  ) {
    return {
      success: false,
      message: "Kelas dengan mata kuliah, periode, dan nama tersebut sudah ada.",
    };
  }

  return {
    success: false,
    message: error instanceof Error ? error.message : "Terjadi kesalahan.",
  };
}

async function validateReferences(data: z.infer<typeof schema>) {
  const [mk] = await db
    .select({ id: mataKuliah.id, aktif: mataKuliah.aktif })
    .from(mataKuliah)
    .where(eq(mataKuliah.id, data.mataKuliahId))
    .limit(1);

  if (!mk || !mk.aktif) {
    return "Mata kuliah tidak ditemukan atau sudah dinonaktifkan.";
  }

  const [periode] = await db
    .select({ id: periodeAkademik.id })
    .from(periodeAkademik)
    .where(eq(periodeAkademik.id, data.periodeAkademikId))
    .limit(1);

  if (!periode) return "Periode akademik tidak ditemukan.";

  const [dosen] = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.id, data.dosenId), eq(user.role, "dosen"), eq(user.aktif, true)))
    .limit(1);

  if (!dosen) return "Dosen tidak ditemukan atau akun dosen tidak aktif.";

  return null;
}

export async function createKelasAction(
  values: unknown,
): Promise<Result> {
  try {
    await requireAdmin();

    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const referenceError = await validateReferences(parsed.data);
    if (referenceError) {
      return { success: false, message: referenceError };
    }

    await db.insert(kelas).values({
      ...parsed.data,
      kuota: parsed.data.kuota || null,
      jadwal: parsed.data.jadwal || null,
    });

    revalidatePath("/dashboard/admin/kelas");

    return { success: true, message: "Kelas berhasil dibuat." };
  } catch (error) {
    return dbError(error);
  }
}

export async function updateKelasAction(
  id: string,
  values: unknown,
): Promise<Result> {
  try {
    await requireAdmin();

    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const [existing] = await db
      .select({
        id: kelas.id,
        mataKuliahId: kelas.mataKuliahId,
        periodeAkademikId: kelas.periodeAkademikId,
        dosenId: kelas.dosenId,
      })
      .from(kelas)
      .where(eq(kelas.id, id))
      .limit(1);

    if (!existing) {
      return {
        success: false,
        message: "Kelas tidak ditemukan.",
      };
    }

    const [hasAudit] = await db
      .select({ id: audit.id })
      .from(audit)
      .where(eq(audit.kelasId, id))
      .limit(1);

    if (
      hasAudit &&
      (
        existing.mataKuliahId !== parsed.data.mataKuliahId ||
        existing.periodeAkademikId !== parsed.data.periodeAkademikId ||
        existing.dosenId !== parsed.data.dosenId
      )
    ) {
      return {
        success: false,
        message:
          "Mata kuliah, periode, dan dosen tidak dapat diubah karena kelas sudah memiliki data audit.",
      };
    }

    const referenceError = await validateReferences(parsed.data);
    if (referenceError) {
      return { success: false, message: referenceError };
    }

    await db
      .update(kelas)
      .set({
        ...parsed.data,
        kuota: parsed.data.kuota || null,
        jadwal: parsed.data.jadwal || null,
      })
      .where(eq(kelas.id, id));

    revalidatePath("/dashboard/admin/kelas");

    return { success: true, message: "Kelas berhasil diperbarui." };
  } catch (error) {
    return dbError(error);
  }
}

export async function deleteKelasAction(
  id: string,
): Promise<Result> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({ id: kelas.id })
      .from(kelas)
      .where(eq(kelas.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Kelas tidak ditemukan." };
    }

    const [hasAudit] = await db
      .select({ id: audit.id })
      .from(audit)
      .where(eq(audit.kelasId, id))
      .limit(1);

    if (hasAudit) {
      return {
        success: false,
        message: "Kelas sudah memiliki data audit dan tidak dapat dihapus.",
      };
    }

    const [hasEvidence] = await db
      .select({ id: bukti.id })
      .from(bukti)
      .where(eq(bukti.kelasId, id))
      .limit(1);

    if (hasEvidence) {
      return {
        success: false,
        message: "Kelas masih memiliki bukti dokumen dan tidak dapat dihapus.",
      };
    }

    const [hasEnrollment] = await db
      .select({ id: pendaftaranKelas.id })
      .from(pendaftaranKelas)
      .where(eq(pendaftaranKelas.kelasId, id))
      .limit(1);

    if (hasEnrollment) {
      return {
        success: false,
        message: "Kelas masih memiliki mahasiswa terdaftar dan tidak dapat dihapus.",
      };
    }

    await db.delete(kelas).where(eq(kelas.id, id));

    revalidatePath("/dashboard/admin/kelas");

    return { success: true, message: "Kelas berhasil dihapus." };
  } catch (error) {
    return dbError(error);
  }
}
