"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { prodi, user } from "@/db/schema";

const prodiSchema = z.object({
  kode: z
    .string()
    .trim()
    .min(2, "Kode prodi minimal 2 karakter")
    .max(20, "Kode prodi maksimal 20 karakter"),

  nama: z
    .string()
    .trim()
    .min(3, "Nama prodi minimal 3 karakter")
    .max(100, "Nama prodi maksimal 100 karakter"),
});

type ActionResult = {
  success: boolean;
  message: string;
};

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user || session.user.role !== "admin") {
    throw new Error("Unauthorized");
  }

  return session.user;
}

function handleError(error: unknown): ActionResult {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  ) {
    return {
      success: false,
      message: "Kode program studi sudah digunakan.",
    };
  }

  return {
    success: false,
    message:
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan pada server.",
  };
}

export async function createProdiAction(
  values: unknown,
): Promise<ActionResult> {
  try {
    await requireAdmin();

    const parsed = prodiSchema.safeParse(values);

    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    await db.insert(prodi).values({
      kode: parsed.data.kode,
      nama: parsed.data.nama,
    });

    revalidatePath("/dashboard/admin/prodi");

    return {
      success: true,
      message: "Program studi berhasil ditambahkan.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function updateProdiAction(
  id: string,
  values: unknown,
): Promise<ActionResult> {
  try {
    await requireAdmin();

    const parsed = prodiSchema.safeParse(values);

    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const [existing] = await db
      .select({ id: prodi.id })
      .from(prodi)
      .where(eq(prodi.id, id))
      .limit(1);

    if (!existing) {
      return {
        success: false,
        message: "Program studi tidak ditemukan.",
      };
    }

    await db
      .update(prodi)
      .set({
        kode: parsed.data.kode,
        nama: parsed.data.nama,
      })
      .where(eq(prodi.id, id));

    revalidatePath("/dashboard/admin/prodi");

    return {
      success: true,
      message: "Program studi berhasil diperbarui.",
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function deleteProdiAction(
  id: string,
): Promise<ActionResult> {
  try {
    await requireAdmin();

    const [existing] = await db
      .select({ id: prodi.id })
      .from(prodi)
      .where(eq(prodi.id, id))
      .limit(1);

    if (!existing) {
      return {
        success: false,
        message: "Program studi tidak ditemukan.",
      };
    }

    const [usedByUser] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.prodiId, id))
      .limit(1);

    if (usedByUser) {
      return {
        success: false,
        message:
          "Prodi tidak dapat dihapus karena masih digunakan oleh pengguna.",
      };
    }

    await db.delete(prodi).where(eq(prodi.id, id));

    revalidatePath("/dashboard/admin/prodi");

    return {
      success: true,
      message: "Program studi berhasil dihapus.",
    };
  } catch (error) {
    return handleError(error);
  }
}
