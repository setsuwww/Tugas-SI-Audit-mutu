
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { auditItem, instrumen, standarMutu } from "@/db/schema";

const kategoriValues = [
  "rps",
  "pelaksanaan",
  "kehadiran",
  "penilaian",
  "evaluasi",
  "lainnya",
] as const;

const schema = z.object({
  standarId: z.string().min(1, "Standar mutu wajib dipilih."),
  kode: z.string().trim().min(2, "Kode minimal 2 karakter.").max(30),
  kategori: z.enum(kategoriValues),
  pertanyaan: z.string().trim().min(5, "Pertanyaan minimal 5 karakter."),
  panduanBukti: z.string().trim().max(1000).nullable(),
  bobot: z.coerce.number().int().min(1).max(100),
  wajibBukti: z.boolean(),
  urutan: z.coerce.number().int().min(0).max(9999),
});

type Result = { success: boolean; message: string };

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
    return { success: false, message: "Kode instrumen sudah digunakan." };
  }

  return {
    success: false,
    message: error instanceof Error ? error.message : "Terjadi kesalahan.",
  };
}

async function getActiveStandard(id: string) {
  const [standard] = await db
    .select({ id: standarMutu.id, aktif: standarMutu.aktif })
    .from(standarMutu)
    .where(eq(standarMutu.id, id))
    .limit(1);

  return standard;
}

export async function createInstrumenAction(values: unknown): Promise<Result> {
  try {
    await requireAdmin();

    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const standard = await getActiveStandard(parsed.data.standarId);

    if (!standard) {
      return { success: false, message: "Standar mutu tidak ditemukan." };
    }

    if (!standard.aktif) {
      return {
        success: false,
        message: "Standar mutu harus aktif sebelum instrumen dibuat.",
      };
    }

    await db.insert(instrumen).values({
      ...parsed.data,
      panduanBukti: parsed.data.panduanBukti || null,
    });

    revalidatePath("/dashboard/admin/instrumen");
    revalidatePath("/dashboard/admin/standar-mutu");

    return { success: true, message: "Instrumen berhasil ditambahkan." };
  } catch (error) {
    return dbError(error);
  }
}

export async function updateInstrumenAction(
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
      .select({ id: instrumen.id })
      .from(instrumen)
      .where(eq(instrumen.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Instrumen tidak ditemukan." };
    }

    const standard = await getActiveStandard(parsed.data.standarId);

    if (!standard) {
      return { success: false, message: "Standar mutu tidak ditemukan." };
    }

    if (!standard.aktif) {
      return {
        success: false,
        message: "Standar mutu harus aktif untuk digunakan instrumen.",
      };
    }

    await db
      .update(instrumen)
      .set({
        ...parsed.data,
        panduanBukti: parsed.data.panduanBukti || null,
      })
      .where(eq(instrumen.id, id));

    revalidatePath("/dashboard/admin/instrumen");
    revalidatePath("/dashboard/admin/standar-mutu");

    return { success: true, message: "Instrumen berhasil diperbarui." };
  } catch (error) {
    return dbError(error);
  }
}

export async function toggleInstrumenAction(id: string): Promise<Result> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({
        aktif: instrumen.aktif,
        standarId: instrumen.standarId,
      })
      .from(instrumen)
      .where(eq(instrumen.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Instrumen tidak ditemukan." };
    }

    if (!existing.aktif) {
      const standard = await getActiveStandard(existing.standarId);

      if (!standard?.aktif) {
        return {
          success: false,
          message: "Aktifkan standar mutu terlebih dahulu.",
        };
      }
    }

    await db
      .update(instrumen)
      .set({ aktif: !existing.aktif })
      .where(eq(instrumen.id, id));

    revalidatePath("/dashboard/admin/instrumen");
    revalidatePath("/dashboard/admin/standar-mutu");

    return {
      success: true,
      message: existing.aktif
        ? "Instrumen dinonaktifkan."
        : "Instrumen diaktifkan.",
    };
  } catch (error) {
    return dbError(error);
  }
}

export async function deleteInstrumenAction(id: string): Promise<Result> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({ id: instrumen.id })
      .from(instrumen)
      .where(eq(instrumen.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Instrumen tidak ditemukan." };
    }

    const [used] = await db
      .select({ id: auditItem.id })
      .from(auditItem)
      .where(eq(auditItem.instrumenId, id))
      .limit(1);

    if (used) {
      return {
        success: false,
        message:
          "Instrumen sudah digunakan dalam audit. Nonaktifkan saja agar riwayat audit tetap terjaga.",
      };
    }

    await db.delete(instrumen).where(eq(instrumen.id, id));

    revalidatePath("/dashboard/admin/instrumen");
    revalidatePath("/dashboard/admin/standar-mutu");

    return { success: true, message: "Instrumen berhasil dihapus." };
  } catch (error) {
    return dbError(error);
  }
}
