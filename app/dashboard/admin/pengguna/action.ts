
"use server";

import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { session, user } from "@/db/schema";

async function requireAdmin() {
  const currentSession = await auth.api.getSession({
    headers: await headers(),
  });

  if (!currentSession || currentSession.user.role !== "admin") {
    throw new Error("Akses ditolak. Khusus administrator.");
  }

  return currentSession.user;
}

const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter."),
  role: z.enum(["admin", "auditor", "dosen", "mahasiswa", "pimpinan"]),
  nidnNim: z.string().trim().max(30).optional(),
  prodiId: z.string().optional(),
  angkatan: z.string().optional(),
  telepon: z.string().trim().max(20).optional(),
});

const createSchema = profileSchema.extend({
  email: z.string().trim().email("Email tidak valid."),
  password: z.string().min(8, "Password minimal 8 karakter."),
});

function normalizeProfile(
  values: z.infer<typeof profileSchema>,
) {
  const angkatan = values.angkatan?.trim();

  return {
    name: values.name,
    role: values.role,
    nidnNim: values.nidnNim?.trim() || null,
    prodiId: values.prodiId || null,
    angkatan: angkatan ? Number(angkatan) : null,
    telepon: values.telepon?.trim() || null,
    updatedAt: new Date(),
  };
}

export async function createUserAction(input: unknown) {
  try {
    await requireAdmin();

    const values = createSchema.parse(input);

    if (
      values.angkatan?.trim() &&
      (!Number.isInteger(Number(values.angkatan)) ||
        Number(values.angkatan) < 1900 ||
        Number(values.angkatan) > 2100)
    ) {
      return {
        success: false,
        message: "Tahun angkatan tidak valid.",
      };
    }

    const profile = normalizeProfile(values);

    // Buat akun melalui Better Auth agar password di-hash
    // menggunakan mekanisme autentikasi yang sama.
    const result = await auth.api.signUpEmail({
      body: {
        name: values.name,
        email: values.email,
        password: values.password,
      },
    });

    if (!result.user?.id) {
      return {
        success: false,
        message: "Akun gagal dibuat.",
      };
    }

    await db
      .update(user)
      .set({
        ...profile,
        emailVerified: true,
        aktif: true,
      })
      .where(eq(user.id, result.user.id));

    return {
      success: true,
      message: "Pengguna berhasil ditambahkan.",
    };
  } catch (error) {
    console.error("CREATE USER:", error);

    return {
      success: false,
      message:
        error instanceof z.ZodError
          ? error.issues[0]?.message ?? "Data tidak valid."
          : "Gagal menambahkan pengguna. Periksa email dan NIDN/NIM.",
    };
  }
}

export async function updateUserAction(
  userId: string,
  input: unknown,
) {
  try {
    const admin = await requireAdmin();
    const values = profileSchema.parse(input);

    if (
      values.angkatan?.trim() &&
      (!Number.isInteger(Number(values.angkatan)) ||
        Number(values.angkatan) < 1900 ||
        Number(values.angkatan) > 2100)
    ) {
      return {
        success: false,
        message: "Tahun angkatan tidak valid.",
      };
    }

    // Admin tidak boleh mengubah role akun miliknya sendiri.
    if (admin.id === userId && values.role !== "admin") {
      return {
        success: false,
        message: "Role akun admin yang sedang digunakan tidak dapat diubah.",
      };
    }

    const existing = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!existing.length) {
      return {
        success: false,
        message: "Pengguna tidak ditemukan.",
      };
    }

    await db
      .update(user)
      .set(normalizeProfile(values))
      .where(eq(user.id, userId));

    return {
      success: true,
      message: "Data pengguna berhasil diperbarui.",
    };
  } catch (error) {
    console.error("UPDATE USER:", error);

    return {
      success: false,
      message:
        error instanceof z.ZodError
          ? error.issues[0]?.message ?? "Data tidak valid."
          : "Gagal memperbarui pengguna. Periksa kembali data yang dimasukkan.",
    };
  }
}

export async function toggleUserStatusAction(
  userId: string,
  aktif: boolean,
) {
  try {
    const admin = await requireAdmin();

    if (admin.id === userId && !aktif) {
      return {
        success: false,
        message: "Kamu tidak bisa menonaktifkan akun sendiri.",
      };
    }

    const existing = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!existing.length) {
      return {
        success: false,
        message: "Pengguna tidak ditemukan.",
      };
    }

    await db
      .update(user)
      .set({
        aktif,
        updatedAt: new Date(),
      })
      .where(eq(user.id, userId));

    // Cabut semua sesi login jika akun dinonaktifkan.
    if (!aktif) {
      await db
        .delete(session)
        .where(eq(session.userId, userId));
    }

    return {
      success: true,
      message: aktif
        ? "Akun berhasil diaktifkan."
        : "Akun berhasil dinonaktifkan.",
    };
  } catch (error) {
    console.error("TOGGLE USER STATUS:", error);

    return {
      success: false,
      message: "Gagal mengubah status akun.",
    };
  }
}
