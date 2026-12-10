"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";

import { user } from "@/db/schema/core";
import {
  audit,
  auditItem,
  temuan,
  periodeAudit,
} from "@/db/schema/audit";
import { kelas } from "@/db/schema/akademik";
import { logAktivitas } from "@/db/schema/system";

const path = "/dashboard/auditor/temuan";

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

async function getAssignedAudit(
  auditId: string,
  auditorId: string,
) {
  const [result] = await db
    .select({
      id: audit.id,
      auditorId: audit.auditorId,
      status: audit.status,
      kelasId: audit.kelasId,
      dosenId: kelas.dosenId,
      periodeAuditId: audit.periodeAuditId,
    })
    .from(audit)
    .innerJoin(kelas, eq(audit.kelasId, kelas.id))
    .where(
      and(
        eq(audit.id, auditId),
        eq(audit.auditorId, auditorId),
      ),
    )
    .limit(1);

  if (!result) {
    throw new Error("Audit tidak ditemukan atau bukan tugas Anda.");
  }

  if (result.dosenId === auditorId) {
    throw new Error("Anda tidak boleh mengaudit kelas yang Anda ajar.");
  }

  return result;
}

function ensureEditable(status: string) {
  if (!["dijadwalkan", "berjalan"].includes(status)) {
    throw new Error(
      "Temuan hanya dapat diubah selama audit belum dikirim.",
    );
  }
}

async function writeActivity(
  userId: string,
  aksi: string,
  entitasId: string,
  detail: Record<string, unknown>,
) {
  await db.insert(logAktivitas).values({
    userId,
    aksi,
    entitas: "temuan",
    entitasId,
    detail,
  });
}

function getDeadline(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function generateFindingCode() {
  const year = new Date().getFullYear();
  const suffix = crypto
    .randomUUID()
    .replaceAll("-", "")
    .slice(0, 8)
    .toUpperCase();

  return `TMN-${year}-${suffix}`;
}

const createSchema = z.object({
  auditId: z.string().min(1, "Pilih audit terlebih dahulu."),
  auditItemId: z.string().nullable().optional(),
  kategori: z.enum(["mayor", "minor", "observasi"]),
  deskripsi: z
    .string()
    .trim()
    .min(10, "Deskripsi minimal 10 karakter.")
    .max(3000),
  akibat: z.string().trim().max(2000).optional(),
  rekomendasi: z.string().trim().max(2000).optional(),
});

export async function createTemuanAction(
  input: z.infer<typeof createSchema>,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();
    const payload = createSchema.parse(input);

    const assignedAudit = await getAssignedAudit(
      payload.auditId,
      auditor.id,
    );

    ensureEditable(assignedAudit.status);

    if (payload.auditItemId) {
      const [item] = await db
        .select({ id: auditItem.id })
        .from(auditItem)
        .where(
          and(
            eq(auditItem.id, payload.auditItemId),
            eq(auditItem.auditId, payload.auditId),
          ),
        )
        .limit(1);

      if (!item) {
        throw new Error("Instrumen tidak termasuk dalam audit ini.");
      }
    }

    const [period] = await db
      .select({
        batasHari: periodeAudit.batasTindakanKorektifHari,
      })
      .from(periodeAudit)
      .where(eq(periodeAudit.id, assignedAudit.periodeAuditId))
      .limit(1);

    if (!period) {
      throw new Error("Periode audit tidak ditemukan.");
    }

    const code = generateFindingCode();
    const deadline = getDeadline(period.batasHari);

    const [created] = await db
      .insert(temuan)
      .values({
        kode: code,
        auditId: payload.auditId,
        auditItemId: payload.auditItemId || null,
        kategori: payload.kategori,
        deskripsi: payload.deskripsi,
        akibat: payload.akibat || null,
        rekomendasi: payload.rekomendasi || null,
        status: "terbuka",
        tenggat: deadline,
        dibuatOleh: auditor.id,
      })
      .returning({
        id: temuan.id,
        kode: temuan.kode,
      });

    await writeActivity(
      auditor.id,
      "temuan.create",
      created.id,
      {
        kode: created.kode,
        auditId: payload.auditId,
        kategori: payload.kategori,
      },
    );

    revalidatePath(path);

    return {
      success: true,
      message: `Temuan ${created.kode} berhasil dibuat.`,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal membuat temuan.",
    };
  }
}

const updateSchema = z.object({
  temuanId: z.string().min(1),
  deskripsi: z
    .string()
    .trim()
    .min(10, "Deskripsi minimal 10 karakter.")
    .max(3000),
  akibat: z.string().trim().max(2000).optional(),
  rekomendasi: z.string().trim().max(2000).optional(),
});

export async function updateTemuanAction(
  input: z.infer<typeof updateSchema>,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();
    const payload = updateSchema.parse(input);

    const [finding] = await db
      .select({
        id: temuan.id,
        kode: temuan.kode,
        auditId: temuan.auditId,
        statusTemuan: temuan.status,
        auditorId: audit.auditorId,
        statusAudit: audit.status,
        dosenId: kelas.dosenId,
      })
      .from(temuan)
      .innerJoin(audit, eq(temuan.auditId, audit.id))
      .innerJoin(kelas, eq(audit.kelasId, kelas.id))
      .where(eq(temuan.id, payload.temuanId))
      .limit(1);

    if (!finding || finding.auditorId !== auditor.id) {
      throw new Error("Temuan tidak ditemukan atau bukan kewenangan Anda.");
    }

    if (finding.dosenId === auditor.id) {
      throw new Error("Anda tidak boleh mengaudit kelas yang Anda ajar.");
    }

    ensureEditable(finding.statusAudit);

    if (finding.statusTemuan === "ditutup") {
      throw new Error("Temuan yang sudah ditutup tidak dapat diubah.");
    }

    await db
      .update(temuan)
      .set({
        deskripsi: payload.deskripsi,
        akibat: payload.akibat || null,
        rekomendasi: payload.rekomendasi || null,
        updatedAt: new Date(),
      })
      .where(eq(temuan.id, payload.temuanId));

    await writeActivity(
      auditor.id,
      "temuan.update",
      finding.id,
      {
        kode: finding.kode,
      },
    );

    revalidatePath(path);

    return {
      success: true,
      message: `Temuan ${finding.kode} berhasil diperbarui.`,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal memperbarui temuan.",
    };
  }
}
