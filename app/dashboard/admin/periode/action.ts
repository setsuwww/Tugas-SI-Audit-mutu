
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, count, eq, ne } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  kelas,
  logAktivitas,
  periodeAkademik,
  periodeAudit,
} from "@/db/schema";

const periodeSchema = z
  .object({
    tahun: z
      .string()
      .trim()
      .regex(/^\d{4}\/\d{4}$/, "Format tahun harus YYYY/YYYY."),
    semester: z.enum(["ganjil", "genap"]),
    tanggalMulai: z.string().nullable(),
    tanggalSelesai: z.string().nullable(),
    aktif: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.tanggalMulai && data.tanggalSelesai) {
      if (data.tanggalMulai > data.tanggalSelesai) {
        ctx.addIssue({
          code: "custom",
          path: ["tanggalSelesai"],
          message: "Tanggal selesai harus setelah tanggal mulai.",
        });
      }
    }
  });

type PeriodeInput = z.infer<typeof periodeSchema>;

async function requireAdmin() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user || session.user.role !== "admin") {
    throw new Error("Akses ditolak. Hanya admin yang dapat mengelola periode.");
  }

  return session.user;
}

async function writeLog(
  userId: string,
  aksi: string,
  entitasId: string,
  detail: Record<string, unknown>,
) {
  await db.insert(logAktivitas).values({
    userId,
    aksi,
    entitas: "periode_akademik",
    entitasId,
    detail,
  });
}

async function deactivateOtherPeriods(exceptId?: string) {
  if (exceptId) {
    await db
      .update(periodeAkademik)
      .set({ aktif: false })
      .where(ne(periodeAkademik.id, exceptId));
    return;
  }

  await db
    .update(periodeAkademik)
    .set({ aktif: false });
}

export async function createPeriodeAction(input: PeriodeInput) {
  try {
    const user = await requireAdmin();
    const parsed = periodeSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data periode tidak valid.",
      };
    }

    const data = parsed.data;

    const [existing] = await db
      .select({ id: periodeAkademik.id })
      .from(periodeAkademik)
      .where(
        and(
          eq(periodeAkademik.tahun, data.tahun),
          eq(periodeAkademik.semester, data.semester),
        ),
      )
      .limit(1);

    if (existing) {
      return {
        success: false,
        message: "Periode akademik tersebut sudah tersedia.",
      };
    }

    if (data.aktif) {
      await deactivateOtherPeriods();
    }

    const [created] = await db
      .insert(periodeAkademik)
      .values(data)
      .returning({ id: periodeAkademik.id });

    await writeLog(user.id, "periode_akademik.create", created.id, {
      tahun: data.tahun,
      semester: data.semester,
      aktif: data.aktif,
    });

    revalidatePath("/dashboard/admin/periode");
    revalidatePath("/dashboard/admin/kelas");

    return {
      success: true,
      message: "Periode akademik berhasil ditambahkan.",
    };
  } catch (error) {
    console.error("createPeriodeAction:", error);

    return {
      success: false,
      message: "Gagal menambahkan periode akademik.",
    };
  }
}

export async function updatePeriodeAction(
  id: string,
  input: PeriodeInput,
) {
  try {
    const user = await requireAdmin();
    const parsed = periodeSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data periode tidak valid.",
      };
    }

    const data = parsed.data;

    const [existing] = await db
      .select({ id: periodeAkademik.id })
      .from(periodeAkademik)
      .where(eq(periodeAkademik.id, id))
      .limit(1);

    if (!existing) {
      return {
        success: false,
        message: "Periode akademik tidak ditemukan.",
      };
    }

    const [duplicate] = await db
      .select({ id: periodeAkademik.id })
      .from(periodeAkademik)
      .where(
        and(
          eq(periodeAkademik.tahun, data.tahun),
          eq(periodeAkademik.semester, data.semester),
          ne(periodeAkademik.id, id),
        ),
      )
      .limit(1);

    if (duplicate) {
      return {
        success: false,
        message: "Periode akademik tersebut sudah tersedia.",
      };
    }

    if (data.aktif) {
      await deactivateOtherPeriods(id);
    }

    await db
      .update(periodeAkademik)
      .set(data)
      .where(eq(periodeAkademik.id, id));

    await writeLog(user.id, "periode_akademik.update", id, {
      tahun: data.tahun,
      semester: data.semester,
      aktif: data.aktif,
    });

    revalidatePath("/dashboard/admin/periode");
    revalidatePath("/dashboard/admin/kelas");

    return {
      success: true,
      message: "Periode akademik berhasil diperbarui.",
    };
  } catch (error) {
    console.error("updatePeriodeAction:", error);

    return {
      success: false,
      message: "Gagal memperbarui periode akademik.",
    };
  }
}

export async function togglePeriodeAction(id: string) {
  try {
    const user = await requireAdmin();

    const [periode] = await db
      .select()
      .from(periodeAkademik)
      .where(eq(periodeAkademik.id, id))
      .limit(1);

    if (!periode) {
      return {
        success: false,
        message: "Periode akademik tidak ditemukan.",
      };
    }

    const nextActive = !periode.aktif;

    if (nextActive) {
      await deactivateOtherPeriods(id);
    }

    await db
      .update(periodeAkademik)
      .set({ aktif: nextActive })
      .where(eq(periodeAkademik.id, id));

    await writeLog(user.id, "periode_akademik.toggle", id, {
      tahun: periode.tahun,
      semester: periode.semester,
      aktif: nextActive,
    });

    revalidatePath("/dashboard/admin/periode");
    revalidatePath("/dashboard/admin/kelas");

    return {
      success: true,
      message: nextActive
        ? "Periode akademik berhasil diaktifkan."
        : "Periode akademik berhasil dinonaktifkan.",
    };
  } catch (error) {
    console.error("togglePeriodeAction:", error);

    return {
      success: false,
      message: "Gagal mengubah status periode akademik.",
    };
  }
}

export async function deletePeriodeAction(id: string) {
  try {
    const user = await requireAdmin();

    const [periode] = await db
      .select()
      .from(periodeAkademik)
      .where(eq(periodeAkademik.id, id))
      .limit(1);

    if (!periode) {
      return {
        success: false,
        message: "Periode akademik tidak ditemukan.",
      };
    }

    const [classUsage] = await db
      .select({ total: count() })
      .from(kelas)
      .where(eq(kelas.periodeAkademikId, id));

    const [auditUsage] = await db
      .select({ total: count() })
      .from(periodeAudit)
      .where(eq(periodeAudit.periodeAkademikId, id));

    if ((classUsage?.total ?? 0) > 0 || (auditUsage?.total ?? 0) > 0) {
      return {
        success: false,
        message:
          "Periode tidak dapat dihapus karena sudah digunakan oleh kelas atau periode audit.",
      };
    }

    await db
      .delete(periodeAkademik)
      .where(eq(periodeAkademik.id, id));

    await writeLog(user.id, "periode_akademik.delete", id, {
      tahun: periode.tahun,
      semester: periode.semester,
    });

    revalidatePath("/dashboard/admin/periode");
    revalidatePath("/dashboard/admin/kelas");

    return {
      success: true,
      message: "Periode akademik berhasil dihapus.",
    };
  } catch (error) {
    console.error("deletePeriodeAction:", error);

    return {
      success: false,
      message: "Gagal menghapus periode akademik.",
    };
  }
}
