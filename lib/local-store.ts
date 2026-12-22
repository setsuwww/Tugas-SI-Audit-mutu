import crypto from "crypto";

export type UserRole =
  | "admin"
  | "auditor"
  | "dosen"
  | "mahasiswa"
  | "pimpinan";

export type StatusAudit =
  | "dijadwalkan"
  | "berjalan"
  | "menunggu_review"
  | "selesai"
  | "dibatalkan";

export type HasilChecklist =
  | "belum_dinilai"
  | "sesuai"
  | "tidak_sesuai"
  | "observasi"
  | "tidak_berlaku";

export type KategoriTemuan = "mayor" | "minor" | "observasi";

export type StatusTemuan =
  | "terbuka"
  | "menunggu_tindakan"
  | "dalam_perbaikan"
  | "menunggu_verifikasi"
  | "ditutup";

export type StatusTindakan =
  | "draft"
  | "diajukan"
  | "disetujui"
  | "dikerjakan"
  | "selesai"
  | "ditolak";

export type HasilVerifikasi = "efektif" | "belum_efektif";

export type TipeBukti =
  | "rps"
  | "absensi"
  | "nilai"
  | "materi"
  | "soal_ujian"
  | "berita_acara"
  | "bukti_perbaikan"
  | "lainnya";

export type LocalUser = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  nidnNim: string | null;
  prodiNama: string | null;
  aktif: boolean;
};

export type LocalKelas = {
  id: string;
  kodeMK: string;
  namaMK: string;
  sks: number;
  prodiNama: string;
  namaKelas: string;
  tahunAkademik: string;
  semester: "ganjil" | "genap";
  jadwal: string;
  kuota: number;
  jumlahMahasiswa: number;
  jumlahPertemuanRencana: number;
  dosenId: string;
  dosenNama: string;
};

export type LocalAuditItem = {
  id: string;
  auditId: string;
  kodeInstrumen: string;
  kategori: string;
  pertanyaan: string;
  panduanBukti: string;
  bobot: number;
  wajibBukti: boolean;
  urutan: number;
  hasil: HasilChecklist;
  catatan: string;
  dinilaiOlehNama: string | null;
  dinilaiPada: string | null;
};

export type LocalAudit = {
  id: string;
  kelasId: string;
  periodeAuditNama: string;
  batasTindakanKorektifHari: number;
  auditorId: string;
  auditorNama: string;
  tanggalAudit: string | null;
  status: StatusAudit;
  skor: number | null;
  kesimpulan: string | null;
  selesaiPada: string | null;
};

export type LocalBukti = {
  id: string;
  kelasId: string;
  auditItemId: string | null;
  tindakanId: string | null;
  kategoriBukti: "pembelajaran" | "perbaikan";
  tipe: TipeBukti;
  namaFile: string;
  url: string;
  isExternalLink: boolean;
  mimeType: string;
  ukuranByte: number;
  keterangan: string;
  diunggahOlehId: string;
  diunggahOlehNama: string;
  createdAt: string;
};

export type LocalTemuan = {
  id: string;
  kode: string;
  auditId: string;
  kelasId: string;
  auditItemId: string | null;
  kodeInstrumen: string | null;
  kategori: KategoriTemuan;
  deskripsi: string;
  akibat: string;
  rekomendasi: string;
  status: StatusTemuan;
  tenggat: string;
  dibuatOlehNama: string;
  ditutupPada: string | null;
  createdAt: string;
};

export type LocalRiwayatTindakan = {
  id: string;
  waktu: string;
  aktor: string;
  peran: UserRole;
  aksi: string;
  statusBaru: StatusTindakan;
  catatan: string;
};

export type LocalVerifikasi = {
  id: string;
  tindakanId: string;
  verifikatorNama: string;
  hasil: HasilVerifikasi;
  catatan: string;
  createdAt: string;
};

export type LocalTindakanKorektif = {
  id: string;
  temuanId: string;
  akarMasalah: string;
  koreksi: string;
  tindakanPencegahan: string;
  catatanPelaksanaan: string;
  penanggungJawabId: string;
  penanggungJawabNama: string;
  batasWaktu: string;
  status: StatusTindakan;
  catatanPersetujuan: string | null;
  diajukanPada: string | null;
  selesaiPada: string | null;
  createdAt: string;
  updatedAt: string;
  riwayat: LocalRiwayatTindakan[];
};

export type LocalLogAktivitas = {
  id: string;
  userId: string;
  userNama: string;
  aksi: string;
  entitas: string;
  entitasId: string;
  detail: string;
  createdAt: string;
};

export type StoredFileBuffer = {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
};

export type LocalPendaftaranKelas = {
  id: string;
  kelasId: string;
  mahasiswaId: string;
};

export type LocalEvaluasiMahasiswa = {
  id: string;
  kelasId: string;
  mahasiswaId: string;
  mahasiswaNama: string;
  skorMateri: number;
  skorPenyampaian: number;
  skorKetepatanWaktu: number;
  skorRata: number;
  komentar: string;
  createdAt: string;
};

export type LocalStore = {
  users: LocalUser[];
  kelas: LocalKelas[];
  pendaftaran: LocalPendaftaranKelas[];
  evaluasi: LocalEvaluasiMahasiswa[];
  audits: LocalAudit[];
  auditItems: LocalAuditItem[];
  bukti: LocalBukti[];
  temuan: LocalTemuan[];
  tindakan: LocalTindakanKorektif[];
  verifikasi: LocalVerifikasi[];
  logs: LocalLogAktivitas[];
  fileBuffers: Map<string, StoredFileBuffer>;
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function makeSampleBuffer(label: string): StoredFileBuffer {
  const content = `SIPMI — Dokumen Sampel\n${label}\nDiunggah untuk simulasi lokal Audit Mutu Pembelajaran.\n`;
  return {
    buffer: Buffer.from(content, "utf-8"),
    mimeType: "text/plain; charset=utf-8",
    fileName: `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`,
  };
}

function createInitialStore(): LocalStore {
  const defaultPass = process.env.SEED_DEFAULT_PASSWORD || "sipmi123456";
  const fileBuffers = new Map<string, StoredFileBuffer>();

  fileBuffers.set(
    "bukti-1",
    makeSampleBuffer("RPS Dasar Epidemiologi Kelas A 2026-2027"),
  );
  fileBuffers.set(
    "bukti-2",
    makeSampleBuffer("Rekap Absensi Pertemuan 1-10 Dasar Epidemiologi"),
  );
  fileBuffers.set(
    "bukti-3",
    makeSampleBuffer("RPS Biostatistika Terapan Kelas B 2026-2027"),
  );
  fileBuffers.set(
    "bukti-4",
    makeSampleBuffer("Bukti Perbaikan Rekap Nilai UTS Biostatistika"),
  );
  fileBuffers.set(
    "bukti-5",
    makeSampleBuffer("Bukti Perbaikan Soal Ujian Terverifikasi CPMK"),
  );
  fileBuffers.set(
    "bukti-6",
    makeSampleBuffer("RPS Gizi Kesehatan Masyarakat Kelas A 2026-2027"),
  );

  const users: LocalUser[] = [
    {
      id: "user-admin-1",
      name: "Admini SIPMI",
      email: "admin@sipmi.com",
      passwordHash: hashPassword(defaultPass),
      role: "admin",
      nidnNim: null,
      prodiNama: null,
      aktif: true,
    },
    {
      id: "user-auditor-1",
      name: "Dr. Ratna Sari, M.Pd.",
      email: "auditor@sipmi.com",
      passwordHash: hashPassword(defaultPass),
      role: "auditor",
      nidnNim: "0012345678",
      prodiNama: "Kesehatan Masyarakat",
      aktif: true,
    },
    {
      id: "user-dosen-1",
      name: "Dr. Hendra Wijaya, M.Kom.",
      email: "dosen1@sipmi.com",
      passwordHash: hashPassword(defaultPass),
      role: "dosen",
      nidnNim: "0012345679",
      prodiNama: "Kesehatan Masyarakat",
      aktif: true,
    },
    {
      id: "user-dosen-2",
      name: "Dr. Dewi Lestari, M.Kes.",
      email: "dosen2@sipmi.com",
      passwordHash: hashPassword(defaultPass),
      role: "dosen",
      nidnNim: "0012345680",
      prodiNama: "Gizi",
      aktif: true,
    },
    {
      id: "user-mhs-1",
      name: "Nadia Putri",
      email: "mahasiswa1@sipmi.com",
      passwordHash: hashPassword(defaultPass),
      role: "mahasiswa",
      nidnNim: "2024001001",
      prodiNama: "Kesehatan Masyarakat",
      aktif: true,
    },
    {
      id: "user-mhs-2",
      name: "Rizky Pratama",
      email: "mahasiswa2@sipmi.com",
      passwordHash: hashPassword(defaultPass),
      role: "mahasiswa",
      nidnNim: "2024001002",
      prodiNama: "Gizi",
      aktif: true,
    },
    {
      id: "user-pimpinan-1",
      name: "Prof. Ahmad Fauzi, Ph.D.",
      email: "pimpinan@sipmi.com",
      passwordHash: hashPassword(defaultPass),
      role: "pimpinan",
      nidnNim: null,
      prodiNama: null,
      aktif: true,
    },
  ];

  const kelas: LocalKelas[] = [
    {
      id: "kelas-1",
      kodeMK: "EPID-101",
      namaMK: "Dasar Epidemiologi",
      sks: 3,
      prodiNama: "Kesehatan Masyarakat",
      namaKelas: "A",
      tahunAkademik: "2026/2027",
      semester: "ganjil",
      jadwal: "Senin, 08.00 – 10.30 WIB",
      kuota: 45,
      jumlahMahasiswa: 42,
      jumlahPertemuanRencana: 16,
      dosenId: "user-dosen-1",
      dosenNama: "Dr. Hendra Wijaya, M.Kom.",
    },
    {
      id: "kelas-2",
      kodeMK: "BIOS-204",
      namaMK: "Biostatistika Terapan",
      sks: 3,
      prodiNama: "Kesehatan Masyarakat",
      namaKelas: "B",
      tahunAkademik: "2026/2027",
      semester: "ganjil",
      jadwal: "Rabu, 13.00 – 15.30 WIB",
      kuota: 40,
      jumlahMahasiswa: 38,
      jumlahPertemuanRencana: 16,
      dosenId: "user-dosen-1",
      dosenNama: "Dr. Hendra Wijaya, M.Kom.",
    },
    {
      id: "kelas-3",
      kodeMK: "MDK-302",
      namaMK: "Manajemen Data Kesehatan",
      sks: 2,
      prodiNama: "Kesehatan Masyarakat",
      namaKelas: "A",
      tahunAkademik: "2026/2027",
      semester: "ganjil",
      jadwal: "Jumat, 09.30 – 11.10 WIB",
      kuota: 35,
      jumlahMahasiswa: 33,
      jumlahPertemuanRencana: 16,
      dosenId: "user-dosen-1",
      dosenNama: "Dr. Hendra Wijaya, M.Kom.",
    },
    {
      id: "kelas-4",
      kodeMK: "GKM-210",
      namaMK: "Gizi Kesehatan Masyarakat",
      sks: 3,
      prodiNama: "Gizi",
      namaKelas: "A",
      tahunAkademik: "2026/2027",
      semester: "ganjil",
      jadwal: "Selasa, 10.00 – 12.30 WIB",
      kuota: 40,
      jumlahMahasiswa: 36,
      jumlahPertemuanRencana: 16,
      dosenId: "user-dosen-2",
      dosenNama: "Dr. Dewi Lestari, M.Kes.",
    },
  ];

  const pendaftaran: LocalPendaftaranKelas[] = [
    { id: "daftar-1", kelasId: "kelas-1", mahasiswaId: "user-mhs-1" },
    { id: "daftar-2", kelasId: "kelas-2", mahasiswaId: "user-mhs-1" },
    { id: "daftar-3", kelasId: "kelas-1", mahasiswaId: "user-mhs-2" },
    { id: "daftar-4", kelasId: "kelas-4", mahasiswaId: "user-mhs-2" },
  ];

  const evaluasi: LocalEvaluasiMahasiswa[] = [
    {
      id: "eval-1",
      kelasId: "kelas-2",
      mahasiswaId: "user-mhs-1",
      mahasiswaNama: "Nadia Putri",
      skorMateri: 5,
      skorPenyampaian: 4,
      skorKetepatanWaktu: 4,
      skorRata: 4.3,
      komentar: "Penjelasan contoh kasus biostatistika sangat membantu pemahaman materi.",
      createdAt: "2026-12-01T08:30:00.000Z",
    },
  ];

  const audits: LocalAudit[] = [
    {
      id: "audit-1",
      kelasId: "kelas-1",
      periodeAuditNama: "AMI Ganjil 2026/2027",
      batasTindakanKorektifHari: 14,
      auditorId: "user-auditor-1",
      auditorNama: "Dr. Ratna Sari, M.Pd.",
      tanggalAudit: "2026-11-18",
      status: "selesai",
      skor: 75,
      kesimpulan:
        "Pelaksanaan pembelajaran berjalan baik dan RPS tersedia lengkap. Namun perlu segera dilengkapi dokumen rubrik penilaian tugas dan berita acara perkuliahan pertemuan 9–12.",
      selesaiPada: "2026-11-20T09:15:00.000Z",
    },
    {
      id: "audit-2",
      kelasId: "kelas-2",
      periodeAuditNama: "AMI Ganjil 2026/2027",
      batasTindakanKorektifHari: 14,
      auditorId: "user-auditor-1",
      auditorNama: "Dr. Ratna Sari, M.Pd.",
      tanggalAudit: "2026-11-25",
      status: "berjalan",
      skor: 83.3,
      kesimpulan:
        "Dokumentasi penilaian UTS telah diperbarui dan menunggu verifikasi akhir auditor. Soal ujian CPMK telah dinyatakan efektif setelah perbaikan.",
      selesaiPada: null,
    },
    {
      id: "audit-3",
      kelasId: "kelas-3",
      periodeAuditNama: "AMI Ganjil 2026/2027",
      batasTindakanKorektifHari: 14,
      auditorId: "user-auditor-1",
      auditorNama: "Dr. Ratna Sari, M.Pd.",
      tanggalAudit: "2026-12-28",
      status: "dijadwalkan",
      skor: null,
      kesimpulan: null,
      selesaiPada: null,
    },
    {
      id: "audit-4",
      kelasId: "kelas-4",
      periodeAuditNama: "AMI Ganjil 2026/2027",
      batasTindakanKorektifHari: 14,
      auditorId: "user-auditor-1",
      auditorNama: "Dr. Ratna Sari, M.Pd.",
      tanggalAudit: "2026-12-02",
      status: "berjalan",
      skor: 88,
      kesimpulan:
        "RPS dan bahan ajar lengkap, monitoring absensi berjalan tertib. Perlu melampirkan rubrik penilaian praktikum gizi.",
      selesaiPada: null,
    },
  ];

  const auditItems: LocalAuditItem[] = [
    // Audit 1 (Dasar Epidemiologi - A)
    {
      id: "item-1-1",
      auditId: "audit-1",
      kodeInstrumen: "INS-RPS-01",
      kategori: "RPS",
      pertanyaan:
        "Apakah dosen menyediakan RPS sesuai format terbaru dan memuat CPMK serta rencana evaluasi?",
      panduanBukti: "Dokumen RPS yang telah ditandatangani kaprodi.",
      bobot: 2,
      wajibBukti: true,
      urutan: 1,
      hasil: "sesuai",
      catatan: "RPS lengkap, CPMK terpetakan dengan jelas ke setiap pertemuan.",
      dinilaiOlehNama: "Dr. Ratna Sari, M.Pd.",
      dinilaiPada: "2026-11-18T10:10:00.000Z",
    },
    {
      id: "item-1-2",
      auditId: "audit-1",
      kodeInstrumen: "INS-KEH-01",
      kategori: "Kehadiran",
      pertanyaan:
        "Apakah kehadiran dosen dan mahasiswa tercatat secara konsisten sesuai rencana pertemuan?",
      panduanBukti: "Rekap absensi dan berita acara perkuliahan.",
      bobot: 2,
      wajibBukti: true,
      urutan: 2,
      hasil: "observasi",
      catatan:
        "Absensi mahasiswa lengkap sampai pertemuan 10, tetapi berita acara pertemuan 9–12 belum diunggah.",
      dinilaiOlehNama: "Dr. Ratna Sari, M.Pd.",
      dinilaiPada: "2026-11-18T10:25:00.000Z",
    },
    {
      id: "item-1-3",
      auditId: "audit-1",
      kodeInstrumen: "INS-NIL-01",
      kategori: "Penilaian",
      pertanyaan:
        "Apakah rubrik penilaian tugas dan ujian tersedia serta diterapkan secara objektif?",
      panduanBukti: "Rubrik penilaian dan contoh lembar penilaian tugas mahasiswa.",
      bobot: 2,
      wajibBukti: true,
      urutan: 3,
      hasil: "tidak_sesuai",
      catatan: "Belum ditemukan rubrik penilaian tugas kelompok pada arsip bukti kelas.",
      dinilaiOlehNama: "Dr. Ratna Sari, M.Pd.",
      dinilaiPada: "2026-11-18T10:40:00.000Z",
    },
    {
      id: "item-1-4",
      auditId: "audit-1",
      kodeInstrumen: "INS-PEL-01",
      kategori: "Pelaksanaan",
      pertanyaan:
        "Apakah materi pembelajaran tersedia dan selaras dengan pokok bahasan di RPS?",
      panduanBukti: "Modul, slide presentasi, atau bahan ajar di LMS.",
      bobot: 2,
      wajibBukti: false,
      urutan: 4,
      hasil: "sesuai",
      catatan: "Materi pertemuan 1–10 tersedia dan sesuai RPS.",
      dinilaiOlehNama: "Dr. Ratna Sari, M.Pd.",
      dinilaiPada: "2026-11-18T10:55:00.000Z",
    },

    // Audit 2 (Biostatistika Terapan - B)
    {
      id: "item-2-1",
      auditId: "audit-2",
      kodeInstrumen: "INS-RPS-01",
      kategori: "RPS",
      pertanyaan:
        "Apakah dosen menyediakan RPS sesuai format terbaru dan memuat CPMK serta rencana evaluasi?",
      panduanBukti: "Dokumen RPS yang telah ditandatangani kaprodi.",
      bobot: 2,
      wajibBukti: true,
      urutan: 1,
      hasil: "sesuai",
      catatan: "Dokumen RPS telah diunggah lengkap.",
      dinilaiOlehNama: "Dr. Ratna Sari, M.Pd.",
      dinilaiPada: "2026-11-25T08:40:00.000Z",
    },
    {
      id: "item-2-2",
      auditId: "audit-2",
      kodeInstrumen: "INS-NIL-02",
      kategori: "Penilaian",
      pertanyaan:
        "Apakah soal ujian telah divalidasi kesesuaiannya terhadap CPMK?",
      panduanBukti: "Kisi-kisi dan soal ujian bertanda tangan tim kurikulum.",
      bobot: 2,
      wajibBukti: true,
      urutan: 2,
      hasil: "sesuai",
      catatan: "Kisi-kisi awal sempat belum terlampir namun sudah diverifikasi ulang.",
      dinilaiOlehNama: "Dr. Ratna Sari, M.Pd.",
      dinilaiPada: "2026-11-25T09:00:00.000Z",
    },
    {
      id: "item-2-3",
      auditId: "audit-2",
      kodeInstrumen: "INS-EVA-01",
      kategori: "Evaluasi",
      pertanyaan:
        "Apakah umpan balik hasil UTS diberikan kepada mahasiswa tepat waktu?",
      panduanBukti: "Rekap nilai UTS dan bukti pengumuman/pembahasan di kelas.",
      bobot: 2,
      wajibBukti: true,
      urutan: 3,
      hasil: "observasi",
      catatan: "Rekap nilai UTS terlambat 5 hari dari batas ketentuan akademik.",
      dinilaiOlehNama: "Dr. Ratna Sari, M.Pd.",
      dinilaiPada: "2026-11-25T09:20:00.000Z",
    },

    // Audit 3 (Manajemen Data Kesehatan - A)
    {
      id: "item-3-1",
      auditId: "audit-3",
      kodeInstrumen: "INS-RPS-01",
      kategori: "RPS",
      pertanyaan:
        "Apakah dosen menyediakan RPS sesuai format terbaru dan memuat CPMK serta rencana evaluasi?",
      panduanBukti: "Dokumen RPS yang telah ditandatangani kaprodi.",
      bobot: 2,
      wajibBukti: true,
      urutan: 1,
      hasil: "belum_dinilai",
      catatan: "",
      dinilaiOlehNama: null,
      dinilaiPada: null,
    },
    {
      id: "item-3-2",
      auditId: "audit-3",
      kodeInstrumen: "INS-PEL-01",
      kategori: "Pelaksanaan",
      pertanyaan:
        "Apakah materi pembelajaran tersedia dan selaras dengan pokok bahasan di RPS?",
      panduanBukti: "Modul, slide presentasi, atau bahan ajar.",
      bobot: 2,
      wajibBukti: true,
      urutan: 2,
      hasil: "belum_dinilai",
      catatan: "",
      dinilaiOlehNama: null,
      dinilaiPada: null,
    },
  ];

  const bukti: LocalBukti[] = [
    {
      id: "bukti-1",
      kelasId: "kelas-1",
      auditItemId: "item-1-1",
      tindakanId: null,
      kategoriBukti: "pembelajaran",
      tipe: "rps",
      namaFile: "RPS-EPID101-KelasA-2026.pdf",
      url: "/api/bukti/bukti-1",
      isExternalLink: false,
      mimeType: "application/pdf",
      ukuranByte: 428192,
      keterangan: "RPS final yang telah disahkan Kaprodi Kesehatan Masyarakat.",
      diunggahOlehId: "user-dosen-1",
      diunggahOlehNama: "Dr. Hendra Wijaya, M.Kom.",
      createdAt: "2026-11-10T03:30:00.000Z",
    },
    {
      id: "bukti-2",
      kelasId: "kelas-1",
      auditItemId: "item-1-2",
      tindakanId: null,
      kategoriBukti: "pembelajaran",
      tipe: "absensi",
      namaFile: "Rekap-Absensi-EPID101-P1-P10.xlsx",
      url: "/api/bukti/bukti-2",
      isExternalLink: false,
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ukuranByte: 194560,
      keterangan: "Rekap kehadiran mahasiswa dan dosen pertemuan 1 hingga 10.",
      diunggahOlehId: "user-dosen-1",
      diunggahOlehNama: "Dr. Hendra Wijaya, M.Kom.",
      createdAt: "2026-11-12T06:15:00.000Z",
    },
    {
      id: "bukti-3",
      kelasId: "kelas-2",
      auditItemId: "item-2-1",
      tindakanId: null,
      kategoriBukti: "pembelajaran",
      tipe: "rps",
      namaFile: "RPS-BIOS204-KelasB-2026.pdf",
      url: "/api/bukti/bukti-3",
      isExternalLink: false,
      mimeType: "application/pdf",
      ukuranByte: 389120,
      keterangan: "RPS Biostatistika Terapan Semester Ganjil 2026/2027.",
      diunggahOlehId: "user-dosen-1",
      diunggahOlehNama: "Dr. Hendra Wijaya, M.Kom.",
      createdAt: "2026-11-14T02:00:00.000Z",
    },
    {
      id: "bukti-4",
      kelasId: "kelas-2",
      auditItemId: "item-2-3",
      tindakanId: "tindakan-2",
      kategoriBukti: "perbaikan",
      tipe: "bukti_perbaikan",
      namaFile: "Rekap-Nilai-UTS-BIOS204-Final.pdf",
      url: "/api/bukti/bukti-4",
      isExternalLink: false,
      mimeType: "application/pdf",
      ukuranByte: 256410,
      keterangan: "Rekap nilai UTS yang telah dibagikan dan dibahas bersama mahasiswa.",
      diunggahOlehId: "user-dosen-1",
      diunggahOlehNama: "Dr. Hendra Wijaya, M.Kom.",
      createdAt: "2026-12-08T08:40:00.000Z",
    },
    {
      id: "bukti-5",
      kelasId: "kelas-2",
      auditItemId: "item-2-2",
      tindakanId: "tindakan-3",
      kategoriBukti: "perbaikan",
      tipe: "bukti_perbaikan",
      namaFile: "Kisi-Kisi-Dan-Validasi-UTS-BIOS204.pdf",
      url: "/api/bukti/bukti-5",
      isExternalLink: false,
      mimeType: "application/pdf",
      ukuranByte: 312000,
      keterangan: "Kisi-kisi soal UTS beserta tanda tangan validasi tim kurikulum.",
      diunggahOlehId: "user-dosen-1",
      diunggahOlehNama: "Dr. Hendra Wijaya, M.Kom.",
      createdAt: "2026-12-01T04:20:00.000Z",
    },
    {
      id: "bukti-6",
      kelasId: "kelas-4",
      auditItemId: null,
      tindakanId: null,
      kategoriBukti: "pembelajaran",
      tipe: "rps",
      namaFile: "RPS-GKM210-KelasA-2026.pdf",
      url: "/api/bukti/bukti-6",
      isExternalLink: false,
      mimeType: "application/pdf",
      ukuranByte: 405000,
      keterangan: "RPS Gizi Kesehatan Masyarakat Semester Ganjil 2026/2027.",
      diunggahOlehId: "user-dosen-2",
      diunggahOlehNama: "Dr. Dewi Lestari, M.Kes.",
      createdAt: "2026-11-15T04:00:00.000Z",
    },
  ];

  const temuan: LocalTemuan[] = [
    {
      id: "temuan-1",
      kode: "TMN-2026-0001",
      auditId: "audit-1",
      kelasId: "kelas-1",
      auditItemId: "item-1-3",
      kodeInstrumen: "INS-NIL-01",
      kategori: "mayor",
      deskripsi:
        "Rubrik penilaian tugas kelompok belum tersedia pada arsip bukti pembelajaran sehingga transparansi pembobotan nilai tidak dapat diverifikasi.",
      akibat:
        "Penilaian tugas berisiko kurang objektif dan menyulitkan evaluasi ketercapaian CPMK.",
      rekomendasi:
        "Susun rubrik penilaian analitik lengkap sesuai bobot RPS, unggah ke sistem, dan sosialisasikan kepada mahasiswa.",
      status: "terbuka",
      tenggat: "2026-12-30",
      dibuatOlehNama: "Dr. Ratna Sari, M.Pd.",
      ditutupPada: null,
      createdAt: "2026-11-20T09:10:00.000Z",
    },
    {
      id: "temuan-2",
      kode: "TMN-2026-0002",
      auditId: "audit-1",
      kelasId: "kelas-1",
      auditItemId: "item-1-2",
      kodeInstrumen: "INS-KEH-01",
      kategori: "minor",
      deskripsi:
        "Berita acara perkuliahan untuk pertemuan ke-9 sampai ke-12 belum diunggah sebagai bukti pelaksanaan kelas.",
      akibat: "Rekam jejak pelaksanaan pembelajaran tidak terdokumentasi penuh.",
      rekomendasi:
        "Lengkapi dan unggah berita acara pertemuan 9–12 yang sudah ditandatangani perwakilan mahasiswa.",
      status: "dalam_perbaikan",
      tenggat: "2026-12-28",
      dibuatOlehNama: "Dr. Ratna Sari, M.Pd.",
      ditutupPada: null,
      createdAt: "2026-11-20T09:12:00.000Z",
    },
    {
      id: "temuan-3",
      kode: "TMN-2026-0003",
      auditId: "audit-2",
      kelasId: "kelas-2",
      auditItemId: "item-2-3",
      kodeInstrumen: "INS-EVA-01",
      kategori: "observasi",
      deskripsi:
        "Distribusi dan pembahasan hasil UTS kepada mahasiswa terlambat 5 hari dari batas waktu standar mutu fakultas.",
      akibat:
        "Mahasiswa terlambat menerima umpan balik untuk perbaikan persiapan UAS.",
      rekomendasi:
        "Buat jadwal pengembalian nilai paling lambat 7 hari kerja setelah ujian dan lampirkan bukti pembahasan.",
      status: "menunggu_verifikasi",
      tenggat: "2026-12-26",
      dibuatOlehNama: "Dr. Ratna Sari, M.Pd.",
      ditutupPada: null,
      createdAt: "2026-11-25T09:30:00.000Z",
    },
    {
      id: "temuan-4",
      kode: "TMN-2026-0004",
      auditId: "audit-2",
      kelasId: "kelas-2",
      auditItemId: "item-2-2",
      kodeInstrumen: "INS-NIL-02",
      kategori: "minor",
      deskripsi:
        "Kisi-kisi validasi soal UTS terhadap CPMK belum dilampirkan pada folder bukti awal.",
      akibat: "Penjaminan mutu tidak dapat memastikan keselarasan soal dengan CPMK.",
      rekomendasi:
        "Lampirkan dokumen kisi-kisi soal UTS yang telah disahkan koordinator rumpun mata kuliah.",
      status: "ditutup",
      tenggat: "2026-12-10",
      dibuatOlehNama: "Dr. Ratna Sari, M.Pd.",
      ditutupPada: "2026-12-03T10:00:00.000Z",
      createdAt: "2026-11-25T09:35:00.000Z",
    },
  ];

  const tindakan: LocalTindakanKorektif[] = [
    {
      id: "tindakan-1",
      temuanId: "temuan-2",
      akarMasalah:
        "Berita acara perkuliahan pertemuan 9–12 masih dalam bentuk arsip cetak dan belum sempat dipindai ke format PDF.",
      koreksi:
        "Memindai seluruh berita acara pertemuan 9–12 yang telah ditandatangani perwakilan mahasiswa dan mengunggahnya ke sistem.",
      tindakanPencegahan:
        "Menetapkan jadwal digitalisasi berita acara setiap selesai perkuliahan mingguan.",
      catatanPelaksanaan: "",
      penanggungJawabId: "user-dosen-1",
      penanggungJawabNama: "Dr. Hendra Wijaya, M.Kom.",
      batasWaktu: "2026-12-27",
      status: "disetujui",
      catatanPersetujuan:
        "Rencana koreksi jelas dan relevan. Silakan laksanakan serta unggah berita acara bertanda tangan.",
      diajukanPada: "2026-11-23T03:00:00.000Z",
      selesaiPada: null,
      createdAt: "2026-11-22T07:00:00.000Z",
      updatedAt: "2026-11-24T04:15:00.000Z",
      riwayat: [
        {
          id: "rw-1-1",
          waktu: "2026-11-22T07:00:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Membuat draft rencana tindakan korektif",
          statusBaru: "draft",
          catatan: "Menyusun analisis akar masalah keterlambatan unggah berita acara.",
        },
        {
          id: "rw-1-2",
          waktu: "2026-11-23T03:00:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Mengajukan tindakan korektif ke auditor",
          statusBaru: "diajukan",
          catatan: "Menunggu peninjauan rencana oleh auditor.",
        },
        {
          id: "rw-1-3",
          waktu: "2026-11-24T04:15:00.000Z",
          aktor: "Dr. Ratna Sari, M.Pd.",
          peran: "auditor",
          aksi: "Menyetujui rencana tindakan korektif",
          statusBaru: "disetujui",
          catatan:
            "Rencana koreksi jelas dan relevan. Silakan laksanakan serta unggah berita acara bertanda tangan.",
        },
      ],
    },
    {
      id: "tindakan-2",
      temuanId: "temuan-3",
      akarMasalah:
        "Koreksi lembar ujian dilakukan manual tanpa penjadwalan pengingat batas waktu publikasi nilai.",
      koreksi:
        "Menyelesaikan rekap nilai UTS, memublikasikan ke mahasiswa, serta melaksanakan sesi pembahasan di pertemuan ke-10.",
      tindakanPencegahan:
        "Menambahkan tenggat H+5 penilaian UTS/UAS di kalender pengajaran mata kuliah.",
      catatanPelaksanaan:
        "Nilai UTS telah diumumkan pada 7 Desember 2026 dan sesi pembahasan dilaksanakan tanggal 8 Desember 2026.",
      penanggungJawabId: "user-dosen-1",
      penanggungJawabNama: "Dr. Hendra Wijaya, M.Kom.",
      batasWaktu: "2026-12-20",
      status: "selesai",
      catatanPersetujuan: "Rencana disetujui, lanjutkan pelaksanaan dan lampirkan rekap nilai.",
      diajukanPada: "2026-11-28T02:00:00.000Z",
      selesaiPada: "2026-12-08T09:00:00.000Z",
      createdAt: "2026-11-27T05:00:00.000Z",
      updatedAt: "2026-12-08T09:00:00.000Z",
      riwayat: [
        {
          id: "rw-2-1",
          waktu: "2026-11-27T05:00:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Membuat rencana tindakan korektif",
          statusBaru: "draft",
          catatan: "Identifikasi penyebab keterlambatan pengumuman nilai UTS.",
        },
        {
          id: "rw-2-2",
          waktu: "2026-11-28T02:00:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Mengajukan tindakan korektif",
          statusBaru: "diajukan",
          catatan: "Diajukan untuk persetujuan auditor.",
        },
        {
          id: "rw-2-3",
          waktu: "2026-11-29T03:00:00.000Z",
          aktor: "Dr. Ratna Sari, M.Pd.",
          peran: "auditor",
          aksi: "Menyetujui rencana",
          statusBaru: "disetujui",
          catatan: "Rencana disetujui, lanjutkan pelaksanaan dan lampirkan rekap nilai.",
        },
        {
          id: "rw-2-4",
          waktu: "2026-12-05T07:30:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Melaksanakan tindakan perbaikan",
          statusBaru: "dikerjakan",
          catatan: "Rekap nilai sedang difinalisasi dan dijadwalkan pembahasan bersama mahasiswa.",
        },
        {
          id: "rw-2-5",
          waktu: "2026-12-08T09:00:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Mengajukan hasil perbaikan untuk verifikasi auditor",
          statusBaru: "selesai",
          catatan: "Bukti rekap nilai UTS final telah diunggah.",
        },
      ],
    },
    {
      id: "tindakan-3",
      temuanId: "temuan-4",
      akarMasalah:
        "Dokumen kisi-kisi soal belum digabungkan ke paket arsip digital sebelum jadwal audit dimulai.",
      koreksi:
        "Mengunggah dokumen kisi-kisi soal UTS yang sudah ditandatangani koordinator rumpun mata kuliah.",
      tindakanPencegahan:
        "Menggunakan checklist arsip ujian bersama koordinator mata kuliah sebelum UTS/UAS.",
      catatanPelaksanaan:
        "Dokumen validasi kisi-kisi UTS telah disahkan dan diunggah lengkap.",
      penanggungJawabId: "user-dosen-1",
      penanggungJawabNama: "Dr. Hendra Wijaya, M.Kom.",
      batasWaktu: "2026-12-05",
      status: "selesai",
      catatanPersetujuan: "Disetujui untuk segera diunggah.",
      diajukanPada: "2026-11-26T04:00:00.000Z",
      selesaiPada: "2026-12-01T04:25:00.000Z",
      createdAt: "2026-11-26T03:00:00.000Z",
      updatedAt: "2026-12-03T10:00:00.000Z",
      riwayat: [
        {
          id: "rw-3-1",
          waktu: "2026-11-26T03:00:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Membuat rencana tindakan korektif",
          statusBaru: "draft",
          catatan: "Pengumpulan kisi-kisi soal UTS.",
        },
        {
          id: "rw-3-2",
          waktu: "2026-11-26T04:00:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Mengajukan tindakan korektif",
          statusBaru: "diajukan",
          catatan: "Menunggu persetujuan auditor.",
        },
        {
          id: "rw-3-3",
          waktu: "2026-11-27T02:00:00.000Z",
          aktor: "Dr. Ratna Sari, M.Pd.",
          peran: "auditor",
          aksi: "Menyetujui rencana",
          statusBaru: "disetujui",
          catatan: "Disetujui untuk segera diunggah.",
        },
        {
          id: "rw-3-4",
          waktu: "2026-12-01T04:25:00.000Z",
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Mengunggah bukti & mengajukan verifikasi",
          statusBaru: "selesai",
          catatan: "Kisi-kisi validasi soal UTS terlampir.",
        },
      ],
    },
  ];

  const verifikasi: LocalVerifikasi[] = [
    {
      id: "ver-1",
      tindakanId: "tindakan-3",
      verifikatorNama: "Dr. Ratna Sari, M.Pd.",
      hasil: "efektif",
      catatan:
        "Kisi-kisi soal telah divalidasi tim kurikulum dan selaras penuh dengan CPMK. Temuan dinyatakan ditutup.",
      createdAt: "2026-12-03T10:00:00.000Z",
    },
  ];

  const logs: LocalLogAktivitas[] = [
    {
      id: "log-1",
      userId: "user-auditor-1",
      userNama: "Dr. Ratna Sari, M.Pd.",
      aksi: "verifikasi.create",
      entitas: "verifikasi",
      entitasId: "ver-1",
      detail: "Memverifikasi tindakan korektif TMN-2026-0004 sebagai efektif.",
      createdAt: "2026-12-03T10:00:00.000Z",
    },
  ];

  return {
    users,
    kelas,
    pendaftaran,
    evaluasi,
    audits,
    auditItems,
    bukti,
    temuan,
    tindakan,
    verifikasi,
    logs,
    fileBuffers,
  };
}

const globalForStore = globalThis as unknown as {
  __sipmiLocalStore?: LocalStore;
};

export function getLocalStore(): LocalStore {
  if (!globalForStore.__sipmiLocalStore) {
    globalForStore.__sipmiLocalStore = createInitialStore();
  }
  return globalForStore.__sipmiLocalStore;
}

export function appendLog(entry: Omit<LocalLogAktivitas, "id" | "createdAt">) {
  const store = getLocalStore();
  store.logs.unshift({
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  });
}
