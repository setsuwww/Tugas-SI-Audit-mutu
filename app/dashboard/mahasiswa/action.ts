"use server";

import crypto from "crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { appendLog, getLocalStore } from "@/lib/local-store";

const evaluasiSchema = z.object({
  kelasId: z.string().min(1, "Kelas wajib dipilih."),
  skorMateri: z.coerce.number().int().min(1).max(5),
  skorPenyampaian: z.coerce.number().int().min(1).max(5),
  skorKetepatanWaktu: z.coerce.number().int().min(1).max(5),
  komentar: z.string().trim().max(1000, "Komentar maksimal 1000 karakter.").optional(),
});

export type EvaluasiActionResult = {
  success: boolean;
  message: string;
};

export async function submitEvaluasiAction(
  input: z.input<typeof evaluasiSchema>,
): Promise<EvaluasiActionResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user || session.user.role !== "mahasiswa") {
    return { success: false, message: "Akses ditolak. Khusus mahasiswa." };
  }

  const parsed = evaluasiSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message || "Data evaluasi tidak valid.",
    };
  }

  const store = getLocalStore();
  const isEnrolled = store.pendaftaran.some(
    (p) =>
      p.kelasId === parsed.data.kelasId &&
      p.mahasiswaId === session.user.id,
  );
  if (!isEnrolled) {
    return {
      success: false,
      message: "Anda tidak terdaftar pada kelas tersebut.",
    };
  }

  const alreadySubmitted = store.evaluasi.some(
    (e) =>
      e.kelasId === parsed.data.kelasId &&
      e.mahasiswaId === session.user.id,
  );
  if (alreadySubmitted) {
    return {
      success: false,
      message: "Anda sudah mengisi evaluasi untuk kelas ini.",
    };
  }

  const skorRata = Number(
    (
      (parsed.data.skorMateri +
        parsed.data.skorPenyampaian +
        parsed.data.skorKetepatanWaktu) /
      3
    ).toFixed(1),
  );

  const id = `eval-${crypto.randomUUID()}`;
  store.evaluasi.unshift({
    id,
    kelasId: parsed.data.kelasId,
    mahasiswaId: session.user.id,
    mahasiswaNama: session.user.name,
    skorMateri: parsed.data.skorMateri,
    skorPenyampaian: parsed.data.skorPenyampaian,
    skorKetepatanWaktu: parsed.data.skorKetepatanWaktu,
    skorRata,
    komentar: parsed.data.komentar || "",
    createdAt: new Date().toISOString(),
  });

  appendLog({
    userId: session.user.id,
    userNama: session.user.name,
    aksi: "evaluasi.create",
    entitas: "evaluasi",
    entitasId: id,
    detail: `Mengisi evaluasi kelas ${parsed.data.kelasId} (rata-rata ${skorRata}/5).`,
  });

  revalidatePath("/dashboard/mahasiswa");
  revalidatePath("/dashboard/pimpinan");

  return {
    success: true,
    message: "Terima kasih! Evaluasi pembelajaran berhasil disimpan.",
  };
}
