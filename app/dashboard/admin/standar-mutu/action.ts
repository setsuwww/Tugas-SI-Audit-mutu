
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { instrumen, standarMutu } from "@/db/schema";

const schema = z.object({
  kode: z.string().trim().min(2, "Kode minimal 2 karakter.").max(30),
  nama: z.string().trim().min(3, "Nama minimal 3 karakter.").max(150),
  deskripsi: z.string().trim().max(1000).nullable(),
  acuan: z.string().trim().max(150).nullable(),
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
    return { success: false, message: "Kode standar mutu sudah digunakan." };
  }

  return {
    success: false,
    message: error instanceof Error ? error.message : "Terjadi kesalahan.",
  };
}

export async function createStandarMutuAction(values: unknown): Promise<Result> {
  try {
    await requireAdmin();

    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    await db.insert(standarMutu).values({
      ...parsed.data,
      deskripsi: parsed.data.deskripsi || null,
      acuan: parsed.data.acuan || null,
    });

    revalidatePath("/dashboard/admin/standar-mutu");
    revalidatePath("/dashboard/admin/instrumen");

    return { success: true, message: "Standar mutu berhasil ditambahkan." };
  } catch (error) {
    return dbError(error);
  }
}

export async function updateStandarMutuAction(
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
      .select({ id: standarMutu.id })
      .from(standarMutu)
      .where(eq(standarMutu.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Standar mutu tidak ditemukan." };
    }

    await db
      .update(standarMutu)
      .set({
        ...parsed.data,
        deskripsi: parsed.data.deskripsi || null,
        acuan: parsed.data.acuan || null,
      })
      .where(eq(standarMutu.id, id));

    revalidatePath("/dashboard/admin/standar-mutu");
    revalidatePath("/dashboard/admin/instrumen");

    return { success: true, message: "Standar mutu berhasil diperbarui." };
  } catch (error) {
    return dbError(error);
  }
}

export async function toggleStandarMutuAction(id: string): Promise<Result> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({ aktif: standarMutu.aktif })
      .from(standarMutu)
      .where(eq(standarMutu.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Standar mutu tidak ditemukan." };
    }

    if (existing.aktif) {
      const [activeInstrument] = await db
        .select({ id: instrumen.id })
        .from(instrumen)
        .where(
          and(
            eq(instrumen.standarId, id),
            eq(instrumen.aktif, true),
          ),
        )
        .limit(1);

      if (activeInstrument) {
        return {
          success: false,
          message:
            "Nonaktifkan instrumen pada standar ini terlebih dahulu.",
        };
      }
    }

    await db
      .update(standarMutu)
      .set({ aktif: !existing.aktif })
      .where(eq(standarMutu.id, id));

    revalidatePath("/dashboard/admin/standar-mutu");
    revalidatePath("/dashboard/admin/instrumen");

    return {
      success: true,
      message: existing.aktif
        ? "Standar mutu dinonaktifkan."
        : "Standar mutu diaktifkan.",
    };
  } catch (error) {
    return dbError(error);
  }
}

export async function deleteStandarMutuAction(id: string): Promise<Result> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({ id: standarMutu.id })
      .from(standarMutu)
      .where(eq(standarMutu.id, id))
      .limit(1);

    if (!existing) {
      return { success: false, message: "Standar mutu tidak ditemukan." };
    }

    const [used] = await db
      .select({ id: instrumen.id })
      .from(instrumen)
      .where(eq(instrumen.standarId, id))
      .limit(1);

    if (used) {
      return {
        success: false,
        message:
          "Standar mutu masih memiliki instrumen. Hapus atau pindahkan instrumennya terlebih dahulu.",
      };
    }

    await db.delete(standarMutu).where(eq(standarMutu.id, id));

    revalidatePath("/dashboard/admin/standar-mutu");
    revalidatePath("/dashboard/admin/instrumen");

    return { success: true, message: "Standar mutu berhasil dihapus." };
  } catch (error) {
    return dbError(error);
  }
}
