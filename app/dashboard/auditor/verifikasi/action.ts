"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";

import { user } from "@/db/schema/core";
import { kelas } from "@/db/schema/akademik";
import {
  audit,
  temuan,
  tindakanKorektif,
  verifikasi,
} from "@/db/schema/audit";
import { logAktivitas } from "@/db/schema/system";

const path = "/dashboard/auditor/verifikasi";

type ActionResult = {
  success: boolean;
  message: string;
};

async function getAuditor() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Sesi login tidak ditemukan.");
  }

  const [currentUser] = await db
    .select({
      id: user.id,
      role: user.role,
      aktif: user.aktif,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  if (
    !currentUser ||
    currentUser.role !== "auditor" ||
    !currentUser.aktif
  ) {
    throw new Error("Akses hanya untuk auditor aktif.");
  }

  return currentUser;
}

const verifySchema = z
  .object({
    tindakanId: z.string().min(1, "Tindakan korektif tidak valid."),
    hasil: z.enum(["efektif", "belum_efektif"]),
    catatan: z.string().trim().max(2000).optional(),
  })
  .refine(
    (data) =>
      data.hasil !== "belum_efektif" ||
      (data.catatan?.trim().length ?? 0) >= 5,
    {
      message: "Catatan wajib diisi minimal 5 karakter jika belum efektif.",
      path: ["catatan"],
    },
  );

export async function verifyTindakanAction(
  input: z.infer<typeof verifySchema>,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();
    const payload = verifySchema.parse(input);

    const [target] = await db
      .select({
        tindakanId: tindakanKorektif.id,
        statusTindakan: tindakanKorektif.status,
        temuanId: temuan.id,
        kodeTemuan: temuan.kode,
        statusTemuan: temuan.status,
        auditId: audit.id,
        auditorId: audit.auditorId,
        statusAudit: audit.status,
        dosenId: kelas.dosenId,
      })
      .from(tindakanKorektif)
      .innerJoin(temuan, eq(tindakanKorektif.temuanId, temuan.id))
      .innerJoin(audit, eq(temuan.auditId, audit.id))
      .innerJoin(kelas, eq(audit.kelasId, kelas.id))
      .where(eq(tindakanKorektif.id, payload.tindakanId))
      .limit(1);

    if (!target || target.auditorId !== auditor.id) {
      throw new Error(
        "Tindakan korektif tidak ditemukan atau bukan kewenangan Anda.",
      );
    }

    if (target.dosenId === auditor.id) {
      throw new Error("Anda tidak boleh mengaudit kelas yang Anda ajar.");
    }

    if (target.statusTindakan !== "selesai") {
      throw new Error(
        "Tindakan korektif harus berstatus selesai sebelum diverifikasi.",
      );
    }

    if (target.statusTemuan === "ditutup") {
      throw new Error("Temuan ini sudah ditutup.");
    }

    await db.transaction(async (tx) => {
      await tx.insert(verifikasi).values({
        tindakanId: target.tindakanId,
        verifikatorId: auditor.id,
        hasil: payload.hasil,
        catatan: payload.catatan?.trim() || null,
      });

      if (payload.hasil === "efektif") {
        await tx
          .update(temuan)
          .set({
            status: "ditutup",
            ditutupPada: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(temuan.id, target.temuanId));
      } else {
        await tx
          .update(temuan)
          .set({
            status: "dalam_perbaikan",
            ditutupPada: null,
            updatedAt: new Date(),
          })
          .where(eq(temuan.id, target.temuanId));

        await tx
          .update(tindakanKorektif)
          .set({
            status: "dikerjakan",
            selesaiPada: null,
            updatedAt: new Date(),
          })
          .where(eq(tindakanKorektif.id, target.tindakanId));
      }

      await tx.insert(logAktivitas).values({
        userId: auditor.id,
        aksi: "temuan.verifikasi",
        entitas: "verifikasi",
        entitasId: target.tindakanId,
        detail: {
          kodeTemuan: target.kodeTemuan,
          hasil: payload.hasil,
          catatan: payload.catatan?.trim() || null,
        },
      });
    });

    revalidatePath(path);
    revalidatePath("/dashboard/auditor/temuan");

    return {
      success: true,
      message:
        payload.hasil === "efektif"
          ? `Temuan ${target.kodeTemuan} berhasil ditutup.`
          : `Temuan ${target.kodeTemuan} perlu diperbaiki kembali.`,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menyimpan hasil verifikasi.",
    };
  }
}
