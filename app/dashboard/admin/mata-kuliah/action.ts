
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { kelas, mataKuliah } from "@/db/schema";

const schema = z.object({
  kode: z.string().trim().min(2).max(20),
  nama: z.string().trim().min(3).max(150),
  sks: z.coerce.number().int().min(1).max(12),
  semesterPaket: z.coerce.number().int().min(1).max(14).nullable(),
  prodiId: z.string().min(1, "Program studi wajib dipilih."),
  deskripsi: z.string().trim().max(1000).nullable(),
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
    return { success: false, message: "Kode mata kuliah sudah digunakan." };
  }

  return {
    success: false,
    message: error instanceof Error ? error.message : "Terjadi kesalahan.",
  };
}

export async function createMataKuliahAction(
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

    await db.insert(mataKuliah).values({
      ...parsed.data,
      semesterPaket: parsed.data.semesterPaket || null,
      deskripsi: parsed.data.deskripsi || null,
    });

    revalidatePath("/dashboard/admin/mata-kuliah");

    return { success: true, message: "Mata kuliah berhasil ditambahkan." };
  } catch (error) {
    return dbError(error);
  }
}

export async function updateMataKuliahAction(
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
      .select({ id: mataKuliah.id })
      .from(mataKuliah)
      .where(eq(mataKuliah.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Mata kuliah tidak ditemukan." };
    }

    await db
      .update(mataKuliah)
      .set({
        ...parsed.data,
        semesterPaket: parsed.data.semesterPaket || null,
        deskripsi: parsed.data.deskripsi || null,
      })
      .where(eq(mataKuliah.id, id));

    revalidatePath("/dashboard/admin/mata-kuliah");
    revalidatePath("/dashboard/admin/kelas");

    return { success: true, message: "Mata kuliah berhasil diperbarui." };
  } catch (error) {
    return dbError(error);
  }
}

export async function toggleMataKuliahAction(
  id: string,
): Promise<Result> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({ aktif: mataKuliah.aktif })
      .from(mataKuliah)
      .where(eq(mataKuliah.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Mata kuliah tidak ditemukan." };
    }

    await db
      .update(mataKuliah)
      .set({ aktif: !existing.aktif })
      .where(eq(mataKuliah.id, id));

    revalidatePath("/dashboard/admin/mata-kuliah");
    revalidatePath("/dashboard/admin/kelas");

    return {
      success: true,
      message: existing.aktif
        ? "Mata kuliah dinonaktifkan."
        : "Mata kuliah diaktifkan.",
    };
  } catch (error) {
    return dbError(error);
  }
}

export async function deleteMataKuliahAction(
  id: string,
): Promise<Result> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({ id: mataKuliah.id })
      .from(mataKuliah)
      .where(eq(mataKuliah.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Mata kuliah tidak ditemukan." };
    }

    const [used] = await db
      .select({ id: kelas.id })
      .from(kelas)
      .where(eq(kelas.mataKuliahId, id))
      .limit(1);

    if (used) {
      return {
        success: false,
        message:
          "Mata kuliah masih digunakan oleh kelas. Nonaktifkan saja jika sudah tidak digunakan.",
      };
    }

    await db.delete(mataKuliah).where(eq(mataKuliah.id, id));

    revalidatePath("/dashboard/admin/mata-kuliah");

    return { success: true, message: "Mata kuliah berhasil dihapus." };
  } catch (error) {
    return dbError(error);
  }
}
