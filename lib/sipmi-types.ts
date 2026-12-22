export type UserRole = "admin" | "auditor" | "dosen" | "mahasiswa" | "pimpinan";
export type SemesterTipe = "ganjil" | "genap";
export type KategoriInstrumen =
  | "rps"
  | "pelaksanaan"
  | "kehadiran"
  | "penilaian"
  | "evaluasi"
  | "lainnya";
export type StatusPeriodeAudit = "draft" | "berjalan" | "selesai" | "ditutup";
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

export type UserProfile = {
  id: string;
  uid: string;
  name: string;
  role: UserRole;
  prodiId?: string;
  prodiNama?: string;
  angkatan?: number;
  aktif: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type UserPrivateInfo = {
  uid: string;
  email: string;
  nidnNim?: string;
  telepon?: string;
  updatedAt?: string | null;
};

export type UserRecord = UserProfile & {
  email?: string;
  nidnNim?: string;
  telepon?: string;
};

export type ProdiDoc = {
  id: string;
  kode: string;
  nama: string;
  fakultas?: string;
  jenjang?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type PeriodeAkademikDoc = {
  id: string;
  tahun: string;
  semester: SemesterTipe;
  aktif: boolean;
  tanggalMulai?: string;
  tanggalSelesai?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type MataKuliahDoc = {
  id: string;
  kode: string;
  nama: string;
  sks: number;
  semesterPaket?: number;
  prodiId: string;
  prodiNama?: string;
  deskripsi?: string;
  aktif: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KelasDoc = {
  id: string;
  mataKuliahId: string;
  kodeMK: string;
  namaMK: string;
  sks: number;
  periodeAkademikId: string;
  tahunAkademik?: string;
  semester?: SemesterTipe;
  prodiId?: string;
  prodiNama?: string;
  namaKelas: string;
  kuota?: number;
  jadwal?: string;
  jumlahPertemuanRencana?: number;
  dosenId: string;
  dosenNama: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type PendaftaranKelasDoc = {
  id: string;
  kelasId: string;
  mahasiswaId: string;
  mahasiswaNama?: string;
  nilaiAkhir?: number;
  createdAt?: string | null;
};

export type StandarMutuDoc = {
  id: string;
  kode: string;
  nama: string;
  deskripsi?: string;
  acuan?: string;
  aktif: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type InstrumenDoc = {
  id: string;
  standarId: string;
  standarKode?: string;
  kode: string;
  kategori: KategoriInstrumen;
  pertanyaan: string;
  panduanBukti?: string;
  bobot: number;
  wajibBukti: boolean;
  urutan: number;
  aktif: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type PeriodeAuditDoc = {
  id: string;
  nama: string;
  periodeAkademikId: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  batasTindakanKorektifHari: number;
  status: StatusPeriodeAudit;
  catatan?: string;
  dibuatOleh?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type AuditDoc = {
  id: string;
  periodeAuditId: string;
  periodeAuditNama: string;
  batasTindakanKorektifHari?: number;
  kelasId: string;
  kodeMK?: string;
  namaMK?: string;
  namaKelas?: string;
  prodiNama?: string;
  dosenId: string;
  dosenNama?: string;
  auditorId: string;
  auditorNama?: string;
  tanggalAudit?: string;
  status: StatusAudit;
  skor?: number;
  kesimpulan?: string;
  selesaiPada?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type AuditItemDoc = {
  id: string;
  auditId: string;
  kelasId: string;
  dosenId: string;
  auditorId: string;
  instrumenId: string;
  kodeInstrumen: string;
  kategori?: string;
  pertanyaanSnapshot: string;
  panduanBukti?: string;
  bobotSnapshot: number;
  wajibBukti?: boolean;
  urutan?: number;
  hasil: HasilChecklist;
  catatan?: string;
  dinilaiOleh?: string;
  dinilaiOlehNama?: string;
  dinilaiPada?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type BuktiDoc = {
  id: string;
  kelasId: string;
  auditItemId?: string;
  tindakanId?: string;
  ownerId: string;
  diunggahOlehNama: string;
  kategoriBukti: "pembelajaran" | "perbaikan";
  tipe: TipeBukti;
  namaFile: string;
  url: string;
  isExternalLink: boolean;
  keterangan?: string;
  createdAt?: string | null;
};

export type TemuanDoc = {
  id: string;
  kode: string;
  auditId: string;
  kelasId: string;
  dosenId: string;
  auditorId: string;
  dibuatOlehNama?: string;
  auditItemId?: string;
  kodeInstrumen?: string;
  kategori: KategoriTemuan;
  deskripsi: string;
  akibat?: string;
  rekomendasi?: string;
  status: StatusTemuan;
  tenggat?: string;
  ditutupPada?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type RiwayatTindakanItem = {
  id: string;
  waktu: string;
  aktor: string;
  peran: UserRole;
  aksi: string;
  statusBaru: StatusTindakan;
  catatan: string;
};

export type TindakanKorektifDoc = {
  id: string;
  temuanId: string;
  temuanKode?: string;
  kelasId: string;
  auditorId: string;
  penanggungJawabId: string;
  penanggungJawabNama?: string;
  akarMasalah: string;
  koreksi: string;
  tindakanPencegahan?: string;
  catatanPelaksanaan?: string;
  catatanPersetujuan?: string;
  batasWaktu: string;
  status: StatusTindakan;
  riwayat: RiwayatTindakanItem[];
  diajukanPada?: string | null;
  selesaiPada?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type VerifikasiDoc = {
  id: string;
  tindakanId: string;
  temuanId: string;
  kelasId: string;
  dosenId: string;
  verifikatorId: string;
  verifikatorNama?: string;
  hasil: HasilVerifikasi;
  catatan?: string;
  createdAt?: string | null;
};

export type EvaluasiMahasiswaDoc = {
  id: string;
  kelasId: string;
  mahasiswaId: string;
  mahasiswaNama?: string;
  skorMateri: number;
  skorPenyampaian: number;
  skorKetepatanWaktu: number;
  skorRata: number;
  komentar?: string;
  createdAt?: string | null;
};

export type LogAktivitasDoc = {
  id: string;
  actorId: string;
  actorNama?: string;
  aksi: string;
  entitas: string;
  entitasId?: string;
  detail?: string;
  createdAt?: string | null;
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrator",
  auditor: "Auditor",
  dosen: "Dosen",
  mahasiswa: "Mahasiswa",
  pimpinan: "Pimpinan",
};

export const DASHBOARD_BY_ROLE: Record<UserRole, string> = {
  admin: "/dashboard/admin",
  auditor: "/dashboard/auditor",
  dosen: "/dashboard/dosen",
  mahasiswa: "/dashboard/mahasiswa",
  pimpinan: "/dashboard/pimpinan",
};

export const STATUS_AUDIT_LABELS: Record<StatusAudit, string> = {
  dijadwalkan: "Dijadwalkan",
  berjalan: "Berjalan",
  menunggu_review: "Menunggu Review",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

export const HASIL_CHECKLIST_LABELS: Record<HasilChecklist, string> = {
  belum_dinilai: "Belum Dinilai",
  sesuai: "Sesuai",
  tidak_sesuai: "Tidak Sesuai",
  observasi: "Observasi",
  tidak_berlaku: "Tidak Berlaku",
};

export const KATEGORI_TEMUAN_LABELS: Record<KategoriTemuan, string> = {
  mayor: "Mayor",
  minor: "Minor",
  observasi: "Observasi",
};

export const STATUS_TEMUAN_LABELS: Record<StatusTemuan, string> = {
  terbuka: "Terbuka",
  menunggu_tindakan: "Menunggu Tindakan",
  dalam_perbaikan: "Dalam Perbaikan",
  menunggu_verifikasi: "Menunggu Verifikasi",
  ditutup: "Ditutup",
};

export const STATUS_TINDAKAN_LABELS: Record<StatusTindakan, string> = {
  draft: "Draft",
  diajukan: "Diajukan",
  disetujui: "Disetujui",
  dikerjakan: "Sedang Dikerjakan",
  selesai: "Selesai (Menunggu Verifikasi)",
  ditolak: "Ditolak",
};

export const TIPE_BUKTI_LABELS: Record<TipeBukti, string> = {
  rps: "RPS",
  absensi: "Rekap Absensi",
  nilai: "Daftar Nilai",
  materi: "Materi Ajar",
  soal_ujian: "Soal Ujian",
  berita_acara: "Berita Acara",
  bukti_perbaikan: "Bukti Perbaikan",
  lainnya: "Lainnya",
};

export function formatTanggalId(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
