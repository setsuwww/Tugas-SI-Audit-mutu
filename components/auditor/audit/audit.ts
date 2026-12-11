
export type HasilItem =
  | "belum_dinilai"
  | "sesuai"
  | "tidak_sesuai"
  | "observasi"
  | "tidak_berlaku";

export type KategoriTemuan = "mayor" | "minor" | "observasi";

export type StatusAudit =
  | "dijadwalkan"
  | "berjalan"
  | "menunggu_review"
  | "selesai"
  | "dibatalkan";

export type StatusTemuan =
  | "terbuka"
  | "menunggu_tindakan"
  | "dalam_perbaikan"
  | "menunggu_verifikasi"
  | "ditutup";

export type BuktiItem = {
  id: string;
  namaFile: string;
  url: string;
  tipe: string;
  keterangan: string | null;
  createdAt: Date | string;
};

export type AuditItemData = {
  id: string;
  auditId: string;
  instrumenId: string;
  hasil: HasilItem;
  catatan: string | null;
  kodeInstrumen: string;
  kategoriInstrumen: string;
  pertanyaan: string;
  panduanBukti: string | null;
  bobot: number;
  wajibBukti: boolean;
  urutan: number;
  bukti: BuktiItem[];
};

export type TemuanData = {
  id: string;
  auditId: string;
  auditItemId: string | null;
  kode: string;
  kategori: KategoriTemuan;
  deskripsi: string;
  akibat: string | null;
  rekomendasi: string | null;
  status: StatusTemuan;
  tenggat: string | null;
  createdAt: Date | string;
};

export type AuditData = {
  id: string;
  status: StatusAudit;
  tanggalAudit: string | null;
  skor: number | null;
  kesimpulan: string | null;
  periodeAuditId: string;
  namaPeriodeAudit: string;
  batasTindakanKorektifHari: number;
  kelasId: string;
  namaKelas: string;
  jadwal: string | null;
  dosenId: string;
  dosenNama: string;
  kodeMataKuliah: string;
  namaMataKuliah: string;
  tahunAkademik: string;
  semesterAkademik: string;
  items: AuditItemData[];
  temuan: TemuanData[];
};

export type AuditManagementProps = {
  audits: AuditData[];
  currentAuditorId: string;
};
