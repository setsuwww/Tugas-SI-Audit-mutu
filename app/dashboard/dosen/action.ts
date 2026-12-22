"use server";

import crypto from "crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth, type SessionUser } from "@/lib/auth";
import {
  appendLog,
  getLocalStore,
  type LocalRiwayatTindakan,
  type TipeBukti,
} from "@/lib/local-store";

export type DosenActionResult = {
  success: boolean;
  message: string;
};

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_PREFIXES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
];

function isValidExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function revalidateDosenPaths() {
  revalidatePath("/dashboard/dosen");
  revalidatePath("/dashboard/dosen/kelas");
  revalidatePath("/dashboard/dosen/audit");
  revalidatePath("/dashboard/dosen/temuan");
  revalidatePath("/dashboard/dosen/tindakan-korektif");
}

async function requireDosen(): Promise<SessionUser> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Sesi login tidak ditemukan. Silakan masuk kembali.");
  }

  if (session.user.role !== "dosen" || !session.user.aktif) {
    throw new Error("Akses ditolak. Fitur ini khusus untuk peran Dosen.");
  }

  return session.user;
}

const createTindakanSchema = z.object({
  temuanId: z.string().min(1, "Temuan wajib dipilih."),
  akarMasalah: z
    .string()
    .trim()
    .min(10, "Analisis akar masalah minimal 10 karakter.")
    .max(2000),
  koreksi: z
    .string()
    .trim()
    .min(10, "Rencana koreksi/perbaikan minimal 10 karakter.")
    .max(2000),
  tindakanPencegahan: z.string().trim().max(2000).optional().default(""),
  batasWaktu: z.string().min(1, "Target tanggal penyelesaian wajib diisi."),
  langsungAjukan: z.boolean().optional().default(false),
});

const updateTindakanSchema = z.object({
  tindakanId: z.string().min(1),
  akarMasalah: z
    .string()
    .trim()
    .min(10, "Analisis akar masalah minimal 10 karakter.")
    .max(2000),
  koreksi: z
    .string()
    .trim()
    .min(10, "Rencana koreksi/perbaikan minimal 10 karakter.")
    .max(2000),
  tindakanPencegahan: z.string().trim().max(2000).optional().default(""),
  batasWaktu: z.string().min(1, "Target tanggal penyelesaian wajib diisi."),
  langsungAjukan: z.boolean().optional().default(false),
});

const pelaksanaanSchema = z.object({
  tindakanId: z.string().min(1),
  catatanPelaksanaan: z
    .string()
    .trim()
    .min(5, "Catatan pelaksanaan minimal 5 karakter.")
    .max(2000),
});

const submitPerbaikanSchema = z.object({
  tindakanId: z.string().min(1),
  catatanPelaksanaan: z.string().trim().max(2000).optional().default(""),
});

const allowedLearningTypes = new Set<TipeBukti>([
  "rps",
  "absensi",
  "nilai",
  "materi",
  "soal_ujian",
  "berita_acara",
  "lainnya",
]);

function extractError(error: unknown, fallback: string): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

export async function uploadBuktiPembelajaranAction(
  formData: FormData,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const store = getLocalStore();

    const kelasId = String(formData.get("kelasId") ?? "").trim();
    const tipeRaw = String(formData.get("tipe") ?? "lainnya") as TipeBukti;
    const auditItemIdRaw = String(formData.get("auditItemId") ?? "").trim();
    const keterangan = String(formData.get("keterangan") ?? "").trim();
    const linkUrl = String(formData.get("linkUrl") ?? "").trim();
    const namaDokumen = String(formData.get("namaDokumen") ?? "").trim();
    const file = formData.get("file");

    const kelas = store.kelas.find(
      (k) => k.id === kelasId && k.dosenId === dosen.id,
    );
    if (!kelas) {
      return {
        success: false,
        message: "Kelas tidak ditemukan atau bukan tanggung jawab Anda.",
      };
    }

    const audit = store.audits.find((a) => a.kelasId === kelas.id);
    if (audit?.status === "dibatalkan") {
      return {
        success: false,
        message: "Audit kelas ini telah dibatalkan.",
      };
    }

    const tipe: TipeBukti = allowedLearningTypes.has(tipeRaw)
      ? tipeRaw
      : "lainnya";

    const auditItemId =
      auditItemIdRaw &&
      store.auditItems.some(
        (item) => item.id === auditItemIdRaw && item.auditId === audit?.id,
      )
        ? auditItemIdRaw
        : null;

    const buktiId = `bukti-${crypto.randomUUID()}`;
    const hasFile = file instanceof File && file.size > 0;

    if (!hasFile && !linkUrl) {
      return {
        success: false,
        message: "Pilih berkas untuk diunggah atau masukkan tautan dokumen.",
      };
    }

    if (hasFile) {
      if (file.size > MAX_FILE_BYTES) {
        return {
          success: false,
          message: "Ukuran berkas maksimal 5 MB.",
        };
      }

      const mimeType = file.type || "application/octet-stream";
      const isAllowed = ALLOWED_MIME_PREFIXES.some((prefix) =>
        mimeType.startsWith(prefix),
      );
      if (!isAllowed) {
        return {
          success: false,
          message:
            "Format berkas tidak didukung. Gunakan PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, JPG, PNG, atau TXT.",
        };
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const safeFileName = namaDokumen || file.name;

      store.fileBuffers.set(buktiId, {
        buffer,
        mimeType,
        fileName: safeFileName,
      });

      store.bukti.unshift({
        id: buktiId,
        kelasId: kelas.id,
        auditItemId,
        tindakanId: null,
        kategoriBukti: "pembelajaran",
        tipe,
        namaFile: safeFileName,
        url: `/api/bukti/${buktiId}`,
        isExternalLink: false,
        mimeType,
        ukuranByte: file.size,
        keterangan: keterangan || "Bukti pembelajaran diunggah oleh dosen.",
        diunggahOlehId: dosen.id,
        diunggahOlehNama: dosen.name,
        createdAt: new Date().toISOString(),
      });
    } else {
      if (!isValidExternalUrl(linkUrl)) {
        return {
          success: false,
          message: "Tautan dokumen harus diawali dengan http:// atau https://",
        };
      }

      store.bukti.unshift({
        id: buktiId,
        kelasId: kelas.id,
        auditItemId,
        tindakanId: null,
        kategoriBukti: "pembelajaran",
        tipe,
        namaFile: namaDokumen || "Tautan Dokumen Pembelajaran",
        url: linkUrl,
        isExternalLink: true,
        mimeType: "text/uri-list",
        ukuranByte: 0,
        keterangan: keterangan || "Tautan bukti pembelajaran.",
        diunggahOlehId: dosen.id,
        diunggahOlehNama: dosen.name,
        createdAt: new Date().toISOString(),
      });
    }

    appendLog({
      userId: dosen.id,
      userNama: dosen.name,
      aksi: "bukti_pembelajaran.upload",
      entitas: "bukti",
      entitasId: buktiId,
      detail: `Mengunggah bukti pembelajaran (${tipe}) untuk kelas ${kelas.kodeMK} ${kelas.namaKelas}.`,
    });

    revalidateDosenPaths();
    return {
      success: true,
      message: "Bukti pembelajaran berhasil diunggah.",
    };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal mengunggah bukti pembelajaran."),
    };
  }
}

export async function deleteBuktiPembelajaranAction(
  buktiId: string,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const store = getLocalStore();

    const index = store.bukti.findIndex((b) => b.id === buktiId);
    if (index === -1) {
      return { success: false, message: "Bukti tidak ditemukan." };
    }

    const bukti = store.bukti[index];
    const kelas = store.kelas.find((k) => k.id === bukti.kelasId);
    if (!kelas || kelas.dosenId !== dosen.id) {
      return {
        success: false,
        message: "Anda tidak memiliki izin menghapus bukti pada kelas ini.",
      };
    }

    if (bukti.kategoriBukti !== "pembelajaran") {
      return {
        success: false,
        message: "Gunakan halaman Tindakan Korektif untuk mengelola bukti perbaikan.",
      };
    }

    const audit = store.audits.find((a) => a.kelasId === kelas.id);
    if (audit?.status === "selesai") {
      return {
        success: false,
        message: "Bukti pembelajaran tidak dapat dihapus karena audit sudah selesai.",
      };
    }

    store.bukti.splice(index, 1);
    store.fileBuffers.delete(buktiId);

    appendLog({
      userId: dosen.id,
      userNama: dosen.name,
      aksi: "bukti_pembelajaran.delete",
      entitas: "bukti",
      entitasId: buktiId,
      detail: `Menghapus bukti pembelajaran ${bukti.namaFile}.`,
    });

    revalidateDosenPaths();
    return { success: true, message: "Bukti pembelajaran berhasil dihapus." };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal menghapus bukti pembelajaran."),
    };
  }
}

export async function createTindakanKorektifAction(
  input: z.input<typeof createTindakanSchema>,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const values = createTindakanSchema.parse(input);
    const store = getLocalStore();

    const temuan = store.temuan.find((t) => t.id === values.temuanId);
    if (!temuan) {
      return { success: false, message: "Temuan tidak ditemukan." };
    }

    const kelas = store.kelas.find((k) => k.id === temuan.kelasId);
    if (!kelas || kelas.dosenId !== dosen.id) {
      return {
        success: false,
        message: "Anda tidak berwenang menindaklanjuti temuan pada kelas ini.",
      };
    }

    if (temuan.status === "ditutup") {
      return {
        success: false,
        message: "Temuan ini sudah ditutup oleh auditor.",
      };
    }

    const alreadyExists = store.tindakan.some((tk) => tk.temuanId === temuan.id);
    if (alreadyExists) {
      return {
        success: false,
        message: "Rencana tindakan korektif untuk temuan ini sudah ada.",
      };
    }

    const now = new Date().toISOString();
    const newId = `tindakan-${crypto.randomUUID()}`;
    const status = values.langsungAjukan ? "diajukan" : "draft";

    const riwayat: LocalRiwayatTindakan[] = [
      {
        id: `rw-${crypto.randomUUID()}`,
        waktu: now,
        aktor: dosen.name,
        peran: "dosen",
        aksi: "Membuat rencana tindakan korektif",
        statusBaru: "draft",
        catatan: values.koreksi,
      },
    ];

    if (values.langsungAjukan) {
      riwayat.push({
        id: `rw-${crypto.randomUUID()}`,
        waktu: now,
        aktor: dosen.name,
        peran: "dosen" as const,
        aksi: "Mengajukan tindakan korektif ke auditor",
        statusBaru: "diajukan" as const,
        catatan: "Menunggu peninjauan dan persetujuan auditor.",
      });
      temuan.status = "menunggu_tindakan";
    }

    store.tindakan.unshift({
      id: newId,
      temuanId: temuan.id,
      akarMasalah: values.akarMasalah,
      koreksi: values.koreksi,
      tindakanPencegahan: values.tindakanPencegahan,
      catatanPelaksanaan: "",
      penanggungJawabId: dosen.id,
      penanggungJawabNama: dosen.name,
      batasWaktu: values.batasWaktu,
      status,
      catatanPersetujuan: null,
      diajukanPada: values.langsungAjukan ? now : null,
      selesaiPada: null,
      createdAt: now,
      updatedAt: now,
      riwayat,
    });

    appendLog({
      userId: dosen.id,
      userNama: dosen.name,
      aksi: values.langsungAjukan
        ? "tindakan_korektif.submit"
        : "tindakan_korektif.create",
      entitas: "tindakan_korektif",
      entitasId: newId,
      detail: `${values.langsungAjukan ? "Membuat & mengajukan" : "Menyimpan draft"} tindakan korektif untuk ${temuan.kode}.`,
    });

    revalidateDosenPaths();
    return {
      success: true,
      message: values.langsungAjukan
        ? "Rencana tindakan korektif berhasil diajukan kepada auditor."
        : "Rencana tindakan korektif berhasil disimpan sebagai draft.",
    };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal membuat rencana tindakan korektif."),
    };
  }
}

export async function updateTindakanKorektifAction(
  input: z.input<typeof updateTindakanSchema>,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const values = updateTindakanSchema.parse(input);
    const store = getLocalStore();

    const tindakan = store.tindakan.find((tk) => tk.id === values.tindakanId);
    if (!tindakan) {
      return { success: false, message: "Tindakan korektif tidak ditemukan." };
    }

    const temuan = store.temuan.find((t) => t.id === tindakan.temuanId);
    const kelas = temuan
      ? store.kelas.find((k) => k.id === temuan.kelasId)
      : null;

    if (!temuan || !kelas || kelas.dosenId !== dosen.id) {
      return { success: false, message: "Akses ditolak." };
    }

    if (tindakan.status !== "draft" && tindakan.status !== "ditolak") {
      return {
        success: false,
        message:
          "Rencana hanya dapat diubah saat berstatus Draft atau Ditolak auditor.",
      };
    }

    const now = new Date().toISOString();
    tindakan.akarMasalah = values.akarMasalah;
    tindakan.koreksi = values.koreksi;
    tindakan.tindakanPencegahan = values.tindakanPencegahan;
    tindakan.batasWaktu = values.batasWaktu;
    tindakan.updatedAt = now;

    if (values.langsungAjukan) {
      tindakan.status = "diajukan";
      tindakan.diajukanPada = now;
      temuan.status = "menunggu_tindakan";
      tindakan.riwayat.push({
        id: `rw-${crypto.randomUUID()}`,
        waktu: now,
        aktor: dosen.name,
        peran: "dosen",
        aksi: "Memperbarui & mengajukan tindakan korektif ke auditor",
        statusBaru: "diajukan",
        catatan: "Menunggu peninjauan auditor.",
      });
    } else {
      tindakan.riwayat.push({
        id: `rw-${crypto.randomUUID()}`,
        waktu: now,
        aktor: dosen.name,
        peran: "dosen",
        aksi: "Memperbarui draft rencana tindakan korektif",
        statusBaru: tindakan.status,
        catatan: values.koreksi,
      });
    }

    appendLog({
      userId: dosen.id,
      userNama: dosen.name,
      aksi: "tindakan_korektif.update",
      entitas: "tindakan_korektif",
      entitasId: tindakan.id,
      detail: `Memperbarui tindakan korektif untuk ${temuan.kode}.`,
    });

    revalidateDosenPaths();
    return {
      success: true,
      message: values.langsungAjukan
        ? "Perubahan disimpan dan tindakan berhasil diajukan ke auditor."
        : "Perubahan rencana tindakan korektif berhasil disimpan.",
    };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal memperbarui tindakan korektif."),
    };
  }
}

export async function submitTindakanKorektifAction(
  tindakanId: string,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const store = getLocalStore();

    const tindakan = store.tindakan.find((tk) => tk.id === tindakanId);
    if (!tindakan) {
      return { success: false, message: "Tindakan korektif tidak ditemukan." };
    }

    const temuan = store.temuan.find((t) => t.id === tindakan.temuanId);
    const kelas = temuan
      ? store.kelas.find((k) => k.id === temuan.kelasId)
      : null;

    if (!temuan || !kelas || kelas.dosenId !== dosen.id) {
      return { success: false, message: "Akses ditolak." };
    }

    if (tindakan.status !== "draft" && tindakan.status !== "ditolak") {
      return {
        success: false,
        message: "Hanya rencana berstatus Draft atau Ditolak yang dapat diajukan.",
      };
    }

    const now = new Date().toISOString();
    tindakan.status = "diajukan";
    tindakan.diajukanPada = now;
    tindakan.updatedAt = now;
    temuan.status = "menunggu_tindakan";

    tindakan.riwayat.push({
      id: `rw-${crypto.randomUUID()}`,
      waktu: now,
      aktor: dosen.name,
      peran: "dosen",
      aksi: "Mengajukan tindakan korektif ke auditor",
      statusBaru: "diajukan",
      catatan: "Menunggu peninjauan dan persetujuan auditor.",
    });

    appendLog({
      userId: dosen.id,
      userNama: dosen.name,
      aksi: "tindakan_korektif.submit",
      entitas: "tindakan_korektif",
      entitasId: tindakan.id,
      detail: `Mengajukan tindakan korektif ${temuan.kode} untuk ditinjau auditor.`,
    });

    revalidateDosenPaths();
    return {
      success: true,
      message: "Tindakan korektif berhasil diajukan kepada auditor.",
    };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal mengajukan tindakan korektif."),
    };
  }
}

export async function startPelaksanaanTindakanAction(
  input: z.input<typeof pelaksanaanSchema>,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const values = pelaksanaanSchema.parse(input);
    const store = getLocalStore();

    const tindakan = store.tindakan.find((tk) => tk.id === values.tindakanId);
    if (!tindakan) {
      return { success: false, message: "Tindakan korektif tidak ditemukan." };
    }

    const temuan = store.temuan.find((t) => t.id === tindakan.temuanId);
    const kelas = temuan
      ? store.kelas.find((k) => k.id === temuan.kelasId)
      : null;

    if (!temuan || !kelas || kelas.dosenId !== dosen.id) {
      return { success: false, message: "Akses ditolak." };
    }

    if (tindakan.status !== "disetujui" && tindakan.status !== "dikerjakan") {
      return {
        success: false,
        message:
          "Pelaksanaan hanya dapat dilakukan setelah rencana disetujui auditor.",
      };
    }

    const now = new Date().toISOString();
    const wasApproved = tindakan.status === "disetujui";
    tindakan.status = "dikerjakan";
    tindakan.catatanPelaksanaan = values.catatanPelaksanaan;
    tindakan.updatedAt = now;
    temuan.status = "dalam_perbaikan";

    tindakan.riwayat.push({
      id: `rw-${crypto.randomUUID()}`,
      waktu: now,
      aktor: dosen.name,
      peran: "dosen",
      aksi: wasApproved
        ? "Memulai pelaksanaan tindakan perbaikan"
        : "Memperbarui progres pelaksanaan perbaikan",
      statusBaru: "dikerjakan",
      catatan: values.catatanPelaksanaan,
    });

    appendLog({
      userId: dosen.id,
      userNama: dosen.name,
      aksi: "tindakan_korektif.execute",
      entitas: "tindakan_korektif",
      entitasId: tindakan.id,
      detail: `Mencatat pelaksanaan perbaikan untuk ${temuan.kode}.`,
    });

    revalidateDosenPaths();
    return {
      success: true,
      message: "Progres pelaksanaan perbaikan berhasil disimpan.",
    };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal menyimpan progres pelaksanaan."),
    };
  }
}

export async function uploadBuktiPerbaikanAction(
  formData: FormData,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const store = getLocalStore();

    const tindakanId = String(formData.get("tindakanId") ?? "").trim();
    const keterangan = String(formData.get("keterangan") ?? "").trim();
    const linkUrl = String(formData.get("linkUrl") ?? "").trim();
    const namaDokumen = String(formData.get("namaDokumen") ?? "").trim();
    const file = formData.get("file");

    const tindakan = store.tindakan.find((tk) => tk.id === tindakanId);
    if (!tindakan) {
      return { success: false, message: "Tindakan korektif tidak ditemukan." };
    }

    const temuan = store.temuan.find((t) => t.id === tindakan.temuanId);
    const kelas = temuan
      ? store.kelas.find((k) => k.id === temuan.kelasId)
      : null;

    if (!temuan || !kelas || kelas.dosenId !== dosen.id) {
      return { success: false, message: "Akses ditolak." };
    }

    if (tindakan.status !== "disetujui" && tindakan.status !== "dikerjakan") {
      return {
        success: false,
        message:
          "Bukti perbaikan hanya dapat diunggah saat tindakan berstatus Disetujui atau Dikerjakan.",
      };
    }

    const hasFile = file instanceof File && file.size > 0;
    if (!hasFile && !linkUrl) {
      return {
        success: false,
        message: "Pilih berkas bukti perbaikan atau masukkan tautan dokumen.",
      };
    }

    const buktiId = `bukti-${crypto.randomUUID()}`;
    let displayName = namaDokumen;

    if (hasFile) {
      if (file.size > MAX_FILE_BYTES) {
        return { success: false, message: "Ukuran berkas maksimal 5 MB." };
      }

      const mimeType = file.type || "application/octet-stream";
      const isAllowed = ALLOWED_MIME_PREFIXES.some((prefix) =>
        mimeType.startsWith(prefix),
      );
      if (!isAllowed) {
        return {
          success: false,
          message:
            "Format berkas tidak didukung. Gunakan PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, JPG, PNG, atau TXT.",
        };
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      displayName = namaDokumen || file.name;

      store.fileBuffers.set(buktiId, {
        buffer,
        mimeType,
        fileName: displayName,
      });

      store.bukti.unshift({
        id: buktiId,
        kelasId: kelas.id,
        auditItemId: temuan.auditItemId,
        tindakanId: tindakan.id,
        kategoriBukti: "perbaikan",
        tipe: "bukti_perbaikan",
        namaFile: displayName,
        url: `/api/bukti/${buktiId}`,
        isExternalLink: false,
        mimeType,
        ukuranByte: file.size,
        keterangan: keterangan || "Bukti pelaksanaan perbaikan.",
        diunggahOlehId: dosen.id,
        diunggahOlehNama: dosen.name,
        createdAt: new Date().toISOString(),
      });
    } else {
      if (!isValidExternalUrl(linkUrl)) {
        return {
          success: false,
          message: "Tautan dokumen harus diawali dengan http:// atau https://",
        };
      }

      displayName = namaDokumen || "Tautan Bukti Perbaikan";
      store.bukti.unshift({
        id: buktiId,
        kelasId: kelas.id,
        auditItemId: temuan.auditItemId,
        tindakanId: tindakan.id,
        kategoriBukti: "perbaikan",
        tipe: "bukti_perbaikan",
        namaFile: displayName,
        url: linkUrl,
        isExternalLink: true,
        mimeType: "text/uri-list",
        ukuranByte: 0,
        keterangan: keterangan || "Tautan bukti pelaksanaan perbaikan.",
        diunggahOlehId: dosen.id,
        diunggahOlehNama: dosen.name,
        createdAt: new Date().toISOString(),
      });
    }

    const now = new Date().toISOString();
    if (tindakan.status === "disetujui") {
      tindakan.status = "dikerjakan";
      temuan.status = "dalam_perbaikan";
    }
    tindakan.updatedAt = now;
    tindakan.riwayat.push({
      id: `rw-${crypto.randomUUID()}`,
      waktu: now,
      aktor: dosen.name,
      peran: "dosen",
      aksi: "Mengunggah bukti perbaikan",
      statusBaru: tindakan.status,
      catatan: `${displayName}${keterangan ? ` — ${keterangan}` : ""}`,
    });

    appendLog({
      userId: dosen.id,
      userNama: dosen.name,
      aksi: "bukti_perbaikan.upload",
      entitas: "bukti",
      entitasId: buktiId,
      detail: `Mengunggah bukti perbaikan untuk temuan ${temuan.kode}.`,
    });

    revalidateDosenPaths();
    return {
      success: true,
      message: "Bukti perbaikan berhasil diunggah.",
    };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal mengunggah bukti perbaikan."),
    };
  }
}

export async function deleteBuktiPerbaikanAction(
  buktiId: string,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const store = getLocalStore();

    const idx = store.bukti.findIndex((b) => b.id === buktiId);
    if (idx === -1) {
      return { success: false, message: "Bukti perbaikan tidak ditemukan." };
    }

    const bukti = store.bukti[idx];
    if (bukti.kategoriBukti !== "perbaikan" || !bukti.tindakanId) {
      return { success: false, message: "Bukti bukan bukti perbaikan." };
    }

    const tindakan = store.tindakan.find((tk) => tk.id === bukti.tindakanId);
    const kelas = store.kelas.find((k) => k.id === bukti.kelasId);
    if (!tindakan || !kelas || kelas.dosenId !== dosen.id) {
      return { success: false, message: "Akses ditolak." };
    }

    if (tindakan.status === "selesai") {
      return {
        success: false,
        message:
          "Bukti tidak dapat dihapus karena hasil perbaikan sudah diajukan untuk verifikasi.",
      };
    }

    store.bukti.splice(idx, 1);
    store.fileBuffers.delete(buktiId);

    revalidateDosenPaths();
    return { success: true, message: "Bukti perbaikan berhasil dihapus." };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal menghapus bukti perbaikan."),
    };
  }
}

export async function submitHasilPerbaikanAction(
  input: z.input<typeof submitPerbaikanSchema>,
): Promise<DosenActionResult> {
  try {
    const dosen = await requireDosen();
    const values = submitPerbaikanSchema.parse(input);
    const store = getLocalStore();

    const tindakan = store.tindakan.find((tk) => tk.id === values.tindakanId);
    if (!tindakan) {
      return { success: false, message: "Tindakan korektif tidak ditemukan." };
    }

    const temuan = store.temuan.find((t) => t.id === tindakan.temuanId);
    const kelas = temuan
      ? store.kelas.find((k) => k.id === temuan.kelasId)
      : null;

    if (!temuan || !kelas || kelas.dosenId !== dosen.id) {
      return { success: false, message: "Akses ditolak." };
    }

    if (tindakan.status !== "dikerjakan") {
      return {
        success: false,
        message:
          "Mulai pelaksanaan perbaikan dan unggah bukti terlebih dahulu sebelum mengajukan verifikasi.",
      };
    }

    const attachedEvidence = store.bukti.filter(
      (b) => b.tindakanId === tindakan.id && b.kategoriBukti === "perbaikan",
    );
    if (attachedEvidence.length === 0) {
      return {
        success: false,
        message:
          "Minimal 1 bukti perbaikan wajib diunggah sebelum mengajukan verifikasi auditor.",
      };
    }

    const now = new Date().toISOString();
    if (values.catatanPelaksanaan) {
      tindakan.catatanPelaksanaan = values.catatanPelaksanaan;
    }

    // Dosen TIDAK dapat memverifikasi sendiri atau menutup temuan.
    // Status hanya berpindah menjadi selesai / menunggu_verifikasi oleh auditor.
    tindakan.status = "selesai";
    tindakan.selesaiPada = now;
    tindakan.updatedAt = now;
    temuan.status = "menunggu_verifikasi";

    tindakan.riwayat.push({
      id: `rw-${crypto.randomUUID()}`,
      waktu: now,
      aktor: dosen.name,
      peran: "dosen",
      aksi: "Mengajukan hasil perbaikan untuk verifikasi auditor",
      statusBaru: "selesai",
      catatan:
        values.catatanPelaksanaan ||
        `Total ${attachedEvidence.length} bukti perbaikan dilampirkan. Menunggu verifikasi auditor.`,
    });

    appendLog({
      userId: dosen.id,
      userNama: dosen.name,
      aksi: "tindakan_korektif.ready_for_verification",
      entitas: "tindakan_korektif",
      entitasId: tindakan.id,
      detail: `Mengajukan hasil perbaikan ${temuan.kode} untuk diverifikasi auditor.`,
    });

    revalidateDosenPaths();
    return {
      success: true,
      message:
        "Hasil perbaikan berhasil diajukan. Temuan kini menunggu verifikasi auditor.",
    };
  } catch (error) {
    return {
      success: false,
      message: extractError(error, "Gagal mengajukan hasil perbaikan."),
    };
  }
}
