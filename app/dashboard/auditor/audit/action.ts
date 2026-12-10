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
  bukti,
  periodeAudit,
  temuan,
} from "@/db/schema/audit";
import { kelas } from "@/db/schema/akademik";
import { instrumen } from "@/db/schema/mutu";
import { logAktivitas } from "@/db/schema/system";

const auditPath = "/dashboard/auditor/audit";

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
      name: user.name,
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

async function getAssignedAudit(auditId: string, auditorId: string) {
  const [result] = await db
    .select({
      id: audit.id,
      status: audit.status,
      auditorId: audit.auditorId,
      kelasId: kelas.id,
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
    throw new Error("Data audit tidak ditemukan atau bukan tugas Anda.");
  }

  if (result.dosenId === auditorId) {
    throw new Error("Auditor tidak boleh mengaudit kelas yang diajarnya.");
  }

  return result;
}

function ensureAuditEditable(status: string) {
  if (!["dijadwalkan", "berjalan"].includes(status)) {
    throw new Error("Audit ini sudah dikirim atau tidak dapat diubah.");
  }
}

async function writeActivity(
  userId: string,
  aksi: string,
  entitas: string,
  entitasId: string,
  detail: Record<string, unknown>,
) {
  await db.insert(logAktivitas).values({
    userId,
    aksi,
    entitas,
    entitasId,
    detail,
  });
}

const saveAuditItemSchema = z.object({
  auditId: z.string().min(1),
  auditItemId: z.string().min(1),
  hasil: z.enum([
    "sesuai",
    "tidak_sesuai",
    "observasi",
    "tidak_berlaku",
  ]),
  catatan: z.string().max(2000).optional(),
});

export async function saveAuditItemAction(
  input: z.infer<typeof saveAuditItemSchema>,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();
    const payload = saveAuditItemSchema.parse(input);

    const assignedAudit = await getAssignedAudit(
      payload.auditId,
      auditor.id,
    );

    ensureAuditEditable(assignedAudit.status);

    const [item] = await db
      .select({
        id: auditItem.id,
        auditId: auditItem.auditId,
        instrumenId: auditItem.instrumenId,
      })
      .from(auditItem)
      .where(
        and(
          eq(auditItem.id, payload.auditItemId),
          eq(auditItem.auditId, payload.auditId),
        ),
      )
      .limit(1);

    if (!item) {
      throw new Error("Instrumen audit tidak ditemukan.");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(auditItem)
        .set({
          hasil: payload.hasil,
          catatan: payload.catatan?.trim() || null,
          dinilaiOleh: auditor.id,
          dinilaiPada: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(auditItem.id, item.id));

      const items = await tx
        .select({
          hasil: auditItem.hasil,
          bobot: instrumen.bobot,
        })
        .from(auditItem)
        .innerJoin(
          instrumen,
          eq(auditItem.instrumenId, instrumen.id),
        )
        .where(eq(auditItem.auditId, payload.auditId));

      const assessedItems = items.filter(
        (current) =>
          current.hasil !== "belum_dinilai" &&
          current.hasil !== "tidak_berlaku",
      );

      const totalWeight = assessedItems.reduce(
        (total, current) => total + current.bobot,
        0,
      );

      const achievedWeight = assessedItems.reduce((total, current) => {
        if (current.hasil === "sesuai") {
          return total + current.bobot;
        }

        if (current.hasil === "observasi") {
          return total + current.bobot * 0.5;
        }

        return total;
      }, 0);

      const score =
        totalWeight > 0
          ? Number(((achievedWeight / totalWeight) * 100).toFixed(2))
          : null;

      await tx
        .update(audit)
        .set({
          status: "berjalan",
          skor: score,
          updatedAt: new Date(),
        })
        .where(eq(audit.id, payload.auditId));
    });

    await writeActivity(
      auditor.id,
      "audit.item.update",
      "audit_item",
      item.id,
      {
        auditId: payload.auditId,
        hasil: payload.hasil,
      },
    );

    revalidatePath(auditPath);

    return {
      success: true,
      message: "Hasil pemeriksaan berhasil disimpan.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menyimpan hasil pemeriksaan.",
    };
  }
}

const createTemuanSchema = z.object({
  auditId: z.string().min(1),
  auditItemId: z.string().optional().nullable(),
  kategori: z.enum(["mayor", "minor", "observasi"]),
  deskripsi: z.string().trim().min(10).max(3000),
  akibat: z.string().trim().max(2000).optional(),
  rekomendasi: z.string().trim().max(2000).optional(),
});

function getDeadline(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function createTemuanAction(
  input: z.infer<typeof createTemuanSchema>,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();
    const payload = createTemuanSchema.parse(input);

    const assignedAudit = await getAssignedAudit(
      payload.auditId,
      auditor.id,
    );

    ensureAuditEditable(assignedAudit.status);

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
        throw new Error("Instrumen yang dipilih bukan bagian dari audit ini.");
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

    const year = new Date().getFullYear();
    const code = `TMN-${year}-${crypto.randomUUID()
      .replaceAll("-", "")
      .slice(0, 8)
      .toUpperCase()}`;

    const deadline = getDeadline(period.batasHari);

    const [created] = await db
      .insert(temuan)
      .values({
        kode: code,
        auditId: payload.auditId,
        auditItemId: payload.auditItemId || null,
        kategori: payload.kategori,
        deskripsi: payload.deskripsi,
        akibat: payload.akibat?.trim() || null,
        rekomendasi: payload.rekomendasi?.trim() || null,
        status: "menunggu_tindakan",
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
      "temuan",
      created.id,
      {
        kode: created.kode,
        auditId: payload.auditId,
        kategori: payload.kategori,
      },
    );

    revalidatePath(auditPath);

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
          : "Gagal membuat temuan audit.",
    };
  }
}

const completeAuditSchema = z.object({
  auditId: z.string().min(1),
});

export async function completeAuditAction(
  input: z.infer<typeof completeAuditSchema>,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();
    const payload = completeAuditSchema.parse(input);

    const assignedAudit = await getAssignedAudit(
      payload.auditId,
      auditor.id,
    );

    ensureAuditEditable(assignedAudit.status);

    const items = await db
      .select({
        id: auditItem.id,
        hasil: auditItem.hasil,
        instrumenId: auditItem.instrumenId,
        wajibBukti: instrumen.wajibBukti,
      })
      .from(auditItem)
      .innerJoin(
        instrumen,
        eq(auditItem.instrumenId, instrumen.id),
      )
      .where(eq(auditItem.auditId, payload.auditId));

    if (items.length === 0) {
      throw new Error("Audit belum memiliki instrumen pemeriksaan.");
    }

    const unfinished = items.filter(
      (item) => item.hasil === "belum_dinilai",
    );

    if (unfinished.length > 0) {
      throw new Error(
        `Masih ada ${unfinished.length} instrumen yang belum dinilai.`,
      );
    }

    const requiredItemIds = items
      .filter((item) => item.wajibBukti)
      .map((item) => item.id);

    if (requiredItemIds.length > 0) {
      const evidence = await db
        .select({
          auditItemId: bukti.auditItemId,
          instrumenId: bukti.instrumenId,
        })
        .from(bukti)
        .where(eq(bukti.kelasId, assignedAudit.kelasId));

      const missingEvidence = items.filter(
        (item) =>
          item.wajibBukti &&
          !evidence.some(
            (file) =>
              file.auditItemId === item.id ||
              file.instrumenId === item.instrumenId,
          ),
      );

      if (missingEvidence.length > 0) {
        throw new Error(
          `Ada ${missingEvidence.length} instrumen wajib bukti yang belum memiliki bukti.`,
        );
      }
    }

    await db
      .update(audit)
      .set({
        status: "menunggu_review",
        selesaiPada: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(audit.id, payload.auditId));

    await writeActivity(
      auditor.id,
      "audit.submit",
      "audit",
      payload.auditId,
      {
        jumlahInstrumen: items.length,
        status: "menunggu_review",
      },
    );

    revalidatePath(auditPath);

    return {
      success: true,
      message: "Audit berhasil dikirim untuk ditinjau.",
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal mengirim audit.",
    };
  }
}
