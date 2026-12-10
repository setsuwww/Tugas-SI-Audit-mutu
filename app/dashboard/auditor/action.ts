
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db";

import { user } from "@/db/schema/core";
import { logAktivitas } from "@/db/schema/system";
import {
  audit,
  auditItem,
  periodeAudit,
  temuan,
  tindakanKorektif,
  verifikasi,
} from "@/db/schema/audit";
import { kelas } from "@/db/schema/akademik";
import { instrumen } from "@/db/schema/mutu";

const auditorPath = "/dashboard/auditor";
const verificationPath = "/dashboard/auditor/verifikasi";

export type ActionResult = {
  success: boolean;
  message: string;
};

const saveAuditItemSchema = z.object({
  auditId: z.string().min(1, "ID audit wajib diisi"),
  auditItemId: z.string().min(1, "ID item audit wajib diisi"),
  hasil: z.enum([
    "sesuai",
    "tidak_sesuai",
    "observasi",
    "tidak_berlaku",
  ]),
  catatan: z.string().max(2000).default(""),
});

const completeAuditSchema = z.object({
  auditId: z.string().min(1, "ID audit wajib diisi"),
});

const createTemuanSchema = z.object({
  auditId: z.string().min(1, "ID audit wajib diisi"),
  auditItemId: z.string().optional(),
  kategori: z.enum(["mayor", "minor", "observasi"]),
  deskripsi: z.string().trim().min(10).max(5000),
  akibat: z.string().max(2000).default(""),
  rekomendasi: z.string().max(2000).default(""),
});

const verifySchema = z.object({
  tindakanId: z.string().min(1, "ID tindakan wajib diisi"),
  hasil: z.enum(["efektif", "belum_efektif"]),
  catatan: z.string().max(2000).optional(),
});

type SaveAuditItemInput = z.input<typeof saveAuditItemSchema>;
type CompleteAuditInput = z.input<typeof completeAuditSchema>;
type CreateTemuanInput = z.input<typeof createTemuanSchema>;

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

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
    throw new Error("Anda tidak memiliki akses sebagai auditor.");
  }

  return currentUser;
}

async function ensureAssignedAudit(
  auditId: string,
  auditorId: string,
) {
  const [assignedAudit] = await db
    .select({
      id: audit.id,
      auditorId: audit.auditorId,
      kelasId: audit.kelasId,
      dosenId: kelas.dosenId,
      status: audit.status,
    })
    .from(audit)
    .innerJoin(kelas, eq(kelas.id, audit.kelasId))
    .where(
      and(
        eq(audit.id, auditId),
        eq(audit.auditorId, auditorId),
      ),
    )
    .limit(1);

  if (!assignedAudit) {
    throw new Error("Audit tidak ditemukan atau bukan tugas Anda.");
  }

  if (assignedAudit.dosenId === auditorId) {
    throw new Error(
      "Auditor tidak boleh mengaudit kelas yang diampu sendiri.",
    );
  }

  if (
    assignedAudit.status === "selesai" ||
    assignedAudit.status === "dibatalkan"
  ) {
    throw new Error("Audit ini sudah tidak dapat diubah.");
  }

  return assignedAudit;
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

/**
 * Menyimpan hasil checklist audit.
 * Menerima object dan mengembalikan ActionResult.
 */
export async function saveAuditItemAction(
  input: SaveAuditItemInput,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();

    const parsed = saveAuditItemSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        message: "Data checklist tidak valid.",
      };
    }

    const payload = parsed.data;

    const assignedAudit = await ensureAssignedAudit(
      payload.auditId,
      auditor.id,
    );

    const [item] = await db
      .select({
        id: auditItem.id,
        auditId: auditItem.auditId,
      })
      .from(auditItem)
      .where(eq(auditItem.id, payload.auditItemId))
      .limit(1);

    if (!item || item.auditId !== assignedAudit.id) {
      throw new Error("Item checklist tidak sesuai dengan audit.");
    }

    await db
      .update(auditItem)
      .set({
        hasil: payload.hasil,
        catatan: payload.catatan.trim() || null,
        dinilaiOleh: auditor.id,
        dinilaiPada: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(auditItem.id, item.id));

    // Hitung ulang skor berdasarkan bobot instrumen.
    const scoreItems = await db
      .select({
        hasil: auditItem.hasil,
        bobot: instrumen.bobot,
      })
      .from(auditItem)
      .innerJoin(
        instrumen,
        eq(instrumen.id, auditItem.instrumenId),
      )
      .where(eq(auditItem.auditId, item.auditId));

    const assessedItems = scoreItems.filter(
      (row) =>
        row.hasil !== "belum_dinilai" &&
        row.hasil !== "tidak_berlaku",
    );

    const totalWeight = assessedItems.reduce(
      (total, row) => total + row.bobot,
      0,
    );

    const achievedWeight = assessedItems.reduce(
      (total, row) => {
        if (row.hasil === "sesuai") {
          return total + row.bobot;
        }

        if (row.hasil === "observasi") {
          return total + row.bobot * 0.5;
        }

        return total;
      },
      0,
    );

    const score =
      totalWeight > 0
        ? Number(
            ((achievedWeight / totalWeight) * 100).toFixed(2),
          )
        : null;

    await db
      .update(audit)
      .set({
        status: "berjalan",
        skor: score,
        updatedAt: new Date(),
      })
      .where(eq(audit.id, item.auditId));

    await writeActivity(
      auditor.id,
      "audit_item.update",
      "audit_item",
      item.id,
      {
        hasil: payload.hasil,
        auditId: item.auditId,
      },
    );

    revalidatePath(auditorPath);

    return {
      success: true,
      message: "Checklist audit berhasil disimpan.",
    };
  } catch (error) {
    console.error("[SAVE AUDIT ITEM]", error);

    return {
      success: false,
      message: getErrorMessage(
        error,
        "Gagal menyimpan checklist audit.",
      ),
    };
  }
}

/**
 * Menyelesaikan pemeriksaan checklist.
 * Audit masuk ke status menunggu_review.
 */
export async function completeAuditAction(
  input: CompleteAuditInput,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();

    const parsed = completeAuditSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        message: "Audit tidak valid.",
      };
    }

    const { auditId } = parsed.data;

    await ensureAssignedAudit(auditId, auditor.id);

    const items = await db
      .select({
        hasil: auditItem.hasil,
      })
      .from(auditItem)
      .where(eq(auditItem.auditId, auditId));

    if (items.length === 0) {
      throw new Error("Audit belum memiliki item checklist.");
    }

    const hasUnassessed = items.some(
      (item) => item.hasil === "belum_dinilai",
    );

    if (hasUnassessed) {
      throw new Error("Masih ada checklist yang belum dinilai.");
    }

    await db
      .update(audit)
      .set({
        status: "menunggu_review",
        selesaiPada: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(audit.id, auditId));

    await writeActivity(
      auditor.id,
      "audit.complete",
      "audit",
      auditId,
      {
        status: "menunggu_review",
      },
    );

    revalidatePath(auditorPath);

    return {
      success: true,
      message: "Pemeriksaan audit berhasil diselesaikan.",
    };
  } catch (error) {
    console.error("[COMPLETE AUDIT]", error);

    return {
      success: false,
      message: getErrorMessage(
        error,
        "Gagal menyelesaikan audit.",
      ),
    };
  }
}

/**
 * Membuat temuan audit.
 * Kode dan tenggat dibuat otomatis oleh server.
 */
export async function createTemuanAction(
  input: CreateTemuanInput,
): Promise<ActionResult> {
  try {
    const auditor = await getAuditor();

    const parsed = createTemuanSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        message: "Data temuan tidak valid. Periksa kembali isian.",
      };
    }

    const payload = parsed.data;

    await ensureAssignedAudit(payload.auditId, auditor.id);

    if (payload.auditItemId) {
      const [item] = await db
        .select({
          id: auditItem.id,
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
        throw new Error(
          "Item checklist tidak sesuai dengan audit.",
        );
      }
    }

    const [auditPeriod] = await db
      .select({
        batasHari: periodeAudit.batasTindakanKorektifHari,
      })
      .from(audit)
      .innerJoin(
        periodeAudit,
        eq(periodeAudit.id, audit.periodeAuditId),
      )
      .where(eq(audit.id, payload.auditId))
      .limit(1);

    if (!auditPeriod) {
      throw new Error("Periode audit tidak ditemukan.");
    }

    const now = new Date();
    const dueDate = new Date(now);

    dueDate.setDate(
      dueDate.getDate() + auditPeriod.batasHari,
    );

    const year = now.getFullYear();

    const uniqueCode = crypto
      .randomUUID()
      .replaceAll("-", "")
      .slice(0, 8)
      .toUpperCase();

    const findingCode = `TMN-${year}-${uniqueCode}`;

    const [createdFinding] = await db
      .insert(temuan)
      .values({
        kode: findingCode,
        auditId: payload.auditId,
        auditItemId: payload.auditItemId || null,
        kategori: payload.kategori,
        deskripsi: payload.deskripsi.trim(),
        akibat: payload.akibat.trim() || null,
        rekomendasi: payload.rekomendasi.trim() || null,
        status: "menunggu_tindakan",
        tenggat: dueDate.toISOString().slice(0, 10),
        dibuatOleh: auditor.id,
      })
      .returning({
        id: temuan.id,
        kode: temuan.kode,
      });

    if (!createdFinding) {
      throw new Error("Gagal membuat temuan audit.");
    }

    await writeActivity(
      auditor.id,
      "temuan.create",
      "temuan",
      createdFinding.id,
      {
        kode: createdFinding.kode,
        auditId: payload.auditId,
        kategori: payload.kategori,
      },
    );

    revalidatePath(auditorPath);

    return {
      success: true,
      message: `Temuan ${createdFinding.kode} berhasil dibuat.`,
    };
  } catch (error) {
    console.error("[CREATE TEMUAN]", error);

    return {
      success: false,
      message: getErrorMessage(
        error,
        "Gagal membuat temuan.",
      ),
    };
  }
}

/**
 * Memverifikasi tindakan korektif.
 * Tetap menggunakan FormData karena dipakai langsung
 * oleh elemen <form action={verifyTindakanAction}>.
 *
 * Temuan ditutup hanya jika hasil verifikasi efektif.
 */
export async function verifyTindakanAction(
  formData: FormData,
): Promise<void> {
  try {
    const auditor = await getAuditor();

    const parsed = verifySchema.safeParse({
      tindakanId: getFormString(formData, "tindakanId"),
      hasil: getFormString(formData, "hasil"),
      catatan: getFormString(formData, "catatan"),
    });

    if (!parsed.success) {
      throw new Error("Data verifikasi tidak valid.");
    }

    const payload = parsed.data;

    const [target] = await db
      .select({
        tindakanId: tindakanKorektif.id,
        statusTindakan: tindakanKorektif.status,
        temuanId: temuan.id,
        kodeTemuan: temuan.kode,
        statusTemuan: temuan.status,
        auditorId: audit.auditorId,
        dosenId: kelas.dosenId,
      })
      .from(tindakanKorektif)
      .innerJoin(
        temuan,
        eq(tindakanKorektif.temuanId, temuan.id),
      )
      .innerJoin(
        audit,
        eq(temuan.auditId, audit.id),
      )
      .innerJoin(
        kelas,
        eq(audit.kelasId, kelas.id),
      )
      .where(
        eq(tindakanKorektif.id, payload.tindakanId),
      )
      .limit(1);

    if (!target || target.auditorId !== auditor.id) {
      throw new Error(
        "Tindakan korektif tidak ditemukan atau bukan kewenangan Anda.",
      );
    }

    if (target.dosenId === auditor.id) {
      throw new Error(
        "Anda tidak boleh mengaudit kelas yang Anda ajar.",
      );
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
          .where(
            eq(tindakanKorektif.id, target.tindakanId),
          );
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

    revalidatePath(verificationPath);
    revalidatePath(`${auditorPath}/temuan`);
    revalidatePath(auditorPath);
  } catch (error) {
    console.error("[VERIFY TINDAKAN]", error);

    throw error instanceof Error
      ? error
      : new Error("Gagal menyimpan hasil verifikasi.");
  }
}
