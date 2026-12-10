"use server";

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sql } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  audit,
  auditItem,
  instrumen,
  kelas,
  logAktivitas,
  periodeAudit,
  user,
} from "@/db/schema";

const auditSchema = z.object({
  periodeAuditId: z.string().min(1, "Periode audit wajib dipilih."),
  kelasId: z.string().min(1, "Kelas wajib dipilih."),
  auditorId: z.string().min(1, "Auditor wajib dipilih."),
  tanggalAudit: z.string().optional(),
});

type ActionResult = {
  success: boolean;
  message: string;
};

async function getAdminSession() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Sesi login tidak ditemukan.");
  }

  // Role aplikasi disimpan pada additional field Better Auth.
  const [currentUser] = await db
    .select({
      id: user.id,
      role: user.role,
      aktif: user.aktif,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  if (!currentUser || currentUser.role !== "admin" || !currentUser.aktif) {
    throw new Error("Kamu tidak memiliki akses untuk melakukan tindakan ini.");
  }

  return currentUser;
}

export async function createAuditAction(
  input: z.infer<typeof auditSchema>,
): Promise<ActionResult> {
  try {
    const admin = await getAdminSession();
    const parsed = auditSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const data = parsed.data;

    const [periode] = await db
      .select()
      .from(periodeAudit)
      .where(eq(periodeAudit.id, data.periodeAuditId))
      .limit(1);

    if (!periode) {
      return { success: false, message: "Periode audit tidak ditemukan." };
    }

    if (periode.status === "selesai" || periode.status === "ditutup") {
      return {
        success: false,
        message: "Periode audit sudah selesai atau ditutup.",
      };
    }

    const [kelasData] = await db
      .select({
        id: kelas.id,
        dosenId: kelas.dosenId,
        periodeAkademikId: kelas.periodeAkademikId,
      })
      .from(kelas)
      .where(eq(kelas.id, data.kelasId))
      .limit(1);

    if (!kelasData) {
      return { success: false, message: "Kelas tidak ditemukan." };
    }

    if (kelasData.periodeAkademikId !== periode.periodeAkademikId) {
      return {
        success: false,
        message: "Kelas tidak termasuk dalam periode akademik audit ini.",
      };
    }

    if (kelasData.dosenId === data.auditorId) {
      return {
        success: false,
        message: "Dosen pengampu tidak boleh mengaudit kelasnya sendiri.",
      };
    }

    const [auditor] = await db
      .select({
        id: user.id,
        name: user.name,
      })
      .from(user)
      .where(
        and(
          eq(user.id, data.auditorId),
          eq(user.role, "auditor"),
          eq(user.aktif, true),
        ),
      )
      .limit(1);

    if (!auditor) {
      return {
        success: false,
        message: "Auditor tidak ditemukan atau sedang tidak aktif.",
      };
    }

    const [existingAudit] = await db
      .select({ id: audit.id })
      .from(audit)
      .where(
        and(
          eq(audit.periodeAuditId, data.periodeAuditId),
          eq(audit.kelasId, data.kelasId),
        ),
      )
      .limit(1);

    if (existingAudit) {
      return {
        success: false,
        message: "Kelas ini sudah memiliki penugasan audit pada periode tersebut.",
      };
    }

    const dbInfo = await db.execute(sql`
      SELECT
        current_database() AS database_name,
        current_schema() AS schema_name,
        current_setting('search_path') AS search_path
    `);

    const instrumentCheck = await db
      .select({
        id: instrumen.id,
        kode: instrumen.kode,
        aktif: instrumen.aktif,
      })
      .from(instrumen);

    console.log("[DB INFO]", dbInfo);
    console.log("[INSTRUMEN DARI APLIKASI]", instrumentCheck);

    const activeInstruments = await db
      .select({
        id: instrumen.id,
        kode: instrumen.kode,
        pertanyaan: instrumen.pertanyaan,
        bobot: instrumen.bobot,
      })
      .from(instrumen)
      .where(eq(instrumen.aktif, true));

    if (activeInstruments.length === 0) {
      return {
        success: false,
        message: "Belum ada instrumen aktif untuk dijadikan checklist audit.",
      };
    }

    await db.transaction(async (tx) => {
      const [createdAudit] = await tx
        .insert(audit)
        .values({
          periodeAuditId: data.periodeAuditId,
          kelasId: data.kelasId,
          auditorId: data.auditorId,
          tanggalAudit: data.tanggalAudit || null,
          status: "dijadwalkan",
        })
        .returning({ id: audit.id });

      await tx.insert(auditItem).values(
        activeInstruments.map((item) => ({
          auditId: createdAudit.id,
          instrumenId: item.id,
          kodeInstrumen: item.kode,
          pertanyaanSnapshot: item.pertanyaan,
          bobotSnapshot: item.bobot,
          hasil: "belum_dinilai" as const,
        })),
      );

      await tx.insert(logAktivitas).values({
        userId: admin.id,
        aksi: "audit.create",
        entitas: "audit",
        entitasId: createdAudit.id,
        detail: {
          periodeAuditId: data.periodeAuditId,
          kelasId: data.kelasId,
          auditorId: data.auditorId,
          jumlahInstrumen: activeInstruments.length,
        },
      });
    });

    revalidatePath("/dashboard/admin/audit");

    return {
      success: true,
      message: "Penugasan audit berhasil dibuat.",
    };
  } catch (error) {
    console.error("[createAuditAction]", error);

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat membuat penugasan audit.",
    };
  }
}
