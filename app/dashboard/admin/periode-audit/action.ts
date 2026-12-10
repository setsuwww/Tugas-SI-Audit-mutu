"use server";

import { and, eq, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import {
  audit,
  auditItem,
  instrumen,
  kelas,
  logAktivitas,
  periodeAkademik,
  periodeAudit,
  user,
} from "@/db/schema";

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

const periodeAuditSchema = z
  .object({
    nama: z.string().trim().min(3, "Nama periode minimal 3 karakter."),
    periodeAkademikId: z.string().min(1, "Periode akademik wajib dipilih."),
    tanggalMulai: z.string().min(1, "Tanggal mulai wajib diisi."),
    tanggalSelesai: z.string().min(1, "Tanggal selesai wajib diisi."),
    batasTindakanKorektifHari: z.coerce
      .number()
      .int()
      .min(1, "Batas tindakan minimal 1 hari.")
      .max(365, "Batas tindakan maksimal 365 hari."),
    catatan: z.string().trim().optional(),
  })
  .refine(
    (data) => data.tanggalSelesai >= data.tanggalMulai,
    {
      message: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
      path: ["tanggalSelesai"],
    },
  );

export async function createPeriodeAuditAction(
  input: z.infer<typeof periodeAuditSchema>,
): Promise<ActionResult> {
  try {
    const admin = await getAdminSession();
    const parsed = periodeAuditSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const data = parsed.data;

    const [akademik] = await db
      .select({
        id: periodeAkademik.id,
        tahun: periodeAkademik.tahun,
        semester: periodeAkademik.semester,
      })
      .from(periodeAkademik)
      .where(eq(periodeAkademik.id, data.periodeAkademikId))
      .limit(1);

    if (!akademik) {
      return {
        success: false,
        message: "Periode akademik tidak ditemukan.",
      };
    }

    const [existingPeriod] = await db
      .select({ id: periodeAudit.id })
      .from(periodeAudit)
      .where(
        and(
          eq(periodeAudit.periodeAkademikId, data.periodeAkademikId),
          eq(periodeAudit.nama, data.nama),
        ),
      )
      .limit(1);

    if (existingPeriod) {
      return {
        success: false,
        message: "Nama periode audit tersebut sudah digunakan.",
      };
    }

    const [createdPeriod] = await db
      .insert(periodeAudit)
      .values({
        nama: data.nama,
        periodeAkademikId: data.periodeAkademikId,
        tanggalMulai: data.tanggalMulai,
        tanggalSelesai: data.tanggalSelesai,
        batasTindakanKorektifHari: data.batasTindakanKorektifHari,
        catatan: data.catatan || null,
        status: "draft",
        dibuatOleh: admin.id,
      })
      .returning({ id: periodeAudit.id });

    await db.insert(logAktivitas).values({
      userId: admin.id,
      aksi: "periode_audit.create",
      entitas: "periode_audit",
      entitasId: createdPeriod.id,
      detail: {
        nama: data.nama,
        periodeAkademikId: data.periodeAkademikId,
        tahun: akademik.tahun,
        semester: akademik.semester,
      },
    });

    revalidatePath("/dashboard/admin/periode-audit");
    revalidatePath("/dashboard/admin/audit");

    return {
      success: true,
      message: "Periode audit berhasil dibuat.",
    };
  } catch (error) {
    console.error("[createPeriodeAuditAction]", error);

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat membuat periode audit.",
    };
  }
}

const generateAuditSchema = z.object({
  periodeAuditId: z.string().min(1, "Periode audit wajib dipilih."),
  assignments: z
    .array(
      z.object({
        kelasId: z.string().min(1),
        auditorId: z.string().min(1, "Auditor wajib dipilih."),
      }),
    )
    .min(1, "Tidak ada kelas yang dapat dibuatkan audit."),
});

export async function generateAuditMassalAction(
  input: z.infer<typeof generateAuditSchema>,
): Promise<ActionResult> {
  try {
    const admin = await getAdminSession();
    const parsed = generateAuditSchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      };
    }

    const { periodeAuditId, assignments } = parsed.data;

    const [period] = await db
      .select({
        id: periodeAudit.id,
        nama: periodeAudit.nama,
        periodeAkademikId: periodeAudit.periodeAkademikId,
        status: periodeAudit.status,
      })
      .from(periodeAudit)
      .where(eq(periodeAudit.id, periodeAuditId))
      .limit(1);

    if (!period) {
      return {
        success: false,
        message: "Periode audit tidak ditemukan.",
      };
    }

    if (period.status === "selesai" || period.status === "ditutup") {
      return {
        success: false,
        message: "Periode audit sudah selesai atau ditutup.",
      };
    }

    const [academicPeriod] = await db
      .select({ id: periodeAkademik.id })
      .from(periodeAkademik)
      .where(eq(periodeAkademik.id, period.periodeAkademikId))
      .limit(1);

    if (!academicPeriod) {
      return {
        success: false,
        message: "Periode akademik tidak ditemukan.",
      };
    }

    const classes = await db
      .select({
        id: kelas.id,
        dosenId: kelas.dosenId,
        namaKelas: kelas.namaKelas,
      })
      .from(kelas)
      .where(eq(kelas.periodeAkademikId, period.periodeAkademikId));

    if (classes.length === 0) {
      return {
        success: false,
        message: "Belum ada kelas pada periode akademik tersebut.",
      };
    }

    const assignmentMap = new Map(
      assignments.map((item) => [item.kelasId, item.auditorId]),
    );

    if (assignmentMap.size !== assignments.length) {
      return {
        success: false,
        message: "Terdapat penugasan kelas yang duplikat.",
      };
    }

    const classIds = new Set(classes.map((item) => item.id));

    for (const assignment of assignments) {
      if (!classIds.has(assignment.kelasId)) {
        return {
          success: false,
          message: "Terdapat kelas yang bukan bagian dari periode akademik audit.",
        };
      }
    }

    for (const item of classes) {
      if (!assignmentMap.has(item.id)) {
        return {
          success: false,
          message: `Auditor untuk kelas ${item.namaKelas} belum dipilih.`,
        };
      }
    }

    const auditorIds = [...new Set(assignments.map((item) => item.auditorId))];

    const auditors = await db
      .select({
        id: user.id,
        name: user.name,
      })
      .from(user)
      .where(
        and(
          inArray(user.id, auditorIds),
          eq(user.role, "auditor"),
          eq(user.aktif, true),
        ),
      );

    const validAuditorIds = new Set(auditors.map((item) => item.id));

    for (const assignment of assignments) {
      if (!validAuditorIds.has(assignment.auditorId)) {
        return {
          success: false,
          message: "Terdapat auditor yang tidak ditemukan atau tidak aktif.",
        };
      }

      const classData = classes.find(
        (item) => item.id === assignment.kelasId,
      );

      if (classData?.dosenId === assignment.auditorId) {
        return {
          success: false,
          message: `Dosen pengampu kelas ${classData.namaKelas} tidak boleh menjadi auditornya sendiri.`,
        };
      }
    }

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
        message: "Belum ada instrumen aktif untuk checklist audit.",
      };
    }

    const existingAudits = await db
      .select({ kelasId: audit.kelasId })
      .from(audit)
      .where(eq(audit.periodeAuditId, periodeAuditId));

    const existingClassIds = new Set(
      existingAudits.map((item) => item.kelasId),
    );

    const pendingAssignments = assignments.filter(
      (item) => !existingClassIds.has(item.kelasId),
    );

    if (pendingAssignments.length === 0) {
      return {
        success: false,
        message: "Semua kelas sudah memiliki penugasan audit.",
      };
    }

    await db.transaction(async (tx) => {
      const createdAudits = await tx
        .insert(audit)
        .values(
          pendingAssignments.map((item) => ({
            periodeAuditId,
            kelasId: item.kelasId,
            auditorId: item.auditorId,
            status: "dijadwalkan" as const,
          })),
        )
        .returning({
          id: audit.id,
          kelasId: audit.kelasId,
        });

      const auditItems = createdAudits.flatMap((createdAudit) =>
        activeInstruments.map((item) => ({
          auditId: createdAudit.id,
          instrumenId: item.id,
          kodeInstrumen: item.kode,
          pertanyaanSnapshot: item.pertanyaan,
          bobotSnapshot: item.bobot,
          hasil: "belum_dinilai" as const,
        })),
      );

      await tx.insert(auditItem).values(auditItems);

      await tx
        .update(periodeAudit)
        .set({ status: "berjalan" })
        .where(eq(periodeAudit.id, periodeAuditId));

      await tx.insert(logAktivitas).values({
        userId: admin.id,
        aksi: "audit.generate_massal",
        entitas: "periode_audit",
        entitasId: periodeAuditId,
        detail: {
          namaPeriode: period.nama,
          jumlahAudit: createdAudits.length,
          jumlahInstrumen: activeInstruments.length,
          jumlahChecklist: auditItems.length,
          kelasIds: createdAudits.map((item) => item.kelasId),
        },
      });
    });

    revalidatePath("/dashboard/admin/periode-audit");
    revalidatePath("/dashboard/admin/audit");

    return {
      success: true,
      message: `${pendingAssignments.length} penugasan audit berhasil dibuat dengan ${activeInstruments.length} checklist per kelas.`,
    };
  } catch (error) {
    console.error("[generateAuditMassalAction]", error);
    console.error("[DATABASE ERROR CAUSE]",
      error instanceof Error ? error.cause : null
    );

    return {
      success: false,
      message: error instanceof Error
        ? error.message
        : "Terjadi kesalahan saat membuat audit massal.",
    };
  }
}
