import "dotenv/config";

import { eq } from "drizzle-orm";

import { auth } from "../lib/auth";
import { db } from "../db";
import {
  audit,
  auditItem,
  bukti,
  instrumen,
  kelas,
  mataKuliah,
  pendaftaranKelas,
  periodeAkademik,
  periodeAudit,
  prodi,
  standarMutu,
  temuan,
  tindakanKorektif,
  user,
  verifikasi,
} from "../db/schema";

const password = process.env.SEED_DEFAULT_PASSWORD ?? "sipmi123456";

const accounts = [
  {
    name: "Admini SIPMI",
    email: "admin@sipmi.com",
    role: "admin" as const,
    nidnNim: null,
    angkatan: null,
    prodiKode: null,
  },
  {
    name: "Dr. Ratna Sari, M.Pd.",
    email: "auditor@sipmi.com",
    role: "auditor" as const,
    nidnNim: "0012345678",
    angkatan: null,
    prodiKode: "KESMAS",
  },
  {
    name: "Dr. Hendra Wijaya, M.Kom.",
    email: "dosen1@sipmi.com",
    role: "dosen" as const,
    nidnNim: "0012345679",
    angkatan: null,
    prodiKode: "KESMAS",
  },
  {
    name: "Dr. Dewi Lestari, M.Kes.",
    email: "dosen2@sipmi.com",
    role: "dosen" as const,
    nidnNim: "0012345680",
    angkatan: null,
    prodiKode: "GIZI",
  },
  {
    name: "Nadia Putri",
    email: "mahasiswa1@sipmi.com",
    role: "mahasiswa" as const,
    nidnNim: "2024001001",
    angkatan: 2024,
    prodiKode: "KESMAS",
  },
  {
    name: "Rizky Pratama",
    email: "mahasiswa2@sipmi.com",
    role: "mahasiswa" as const,
    nidnNim: "2024001002",
    angkatan: 2024,
    prodiKode: "GIZI",
  },
  {
    name: "Prof. Ahmad Fauzi, Ph.D.",
    email: "pimpinan@sipmi.com",
    role: "pimpinan" as const,
    nidnNim: null,
    angkatan: null,
    prodiKode: null,
  },
];

async function seedAll() {
  console.log("🌱 Starting SIPMI full database seeding (7 accounts + academic & audit data)...\n");

  // 1. Prodi
  await db
    .insert(prodi)
    .values([
      {
        id: "prodi-kesmas",
        kode: "KESMAS",
        nama: "Kesehatan Masyarakat",
        fakultas: "Fakultas Ilmu Kesehatan",
        jenjang: "S1",
      },
      {
        id: "prodi-gizi",
        kode: "GIZI",
        nama: "Gizi",
        fakultas: "Fakultas Ilmu Kesehatan",
        jenjang: "S1",
      },
    ])
    .onConflictDoNothing();

  const prodiMap: Record<string, string> = {
    KESMAS: "prodi-kesmas",
    GIZI: "prodi-gizi",
  };

  // 2. Periode Akademik
  await db
    .insert(periodeAkademik)
    .values({
      id: "periode-2026-ganjil",
      tahun: "2026/2027",
      semester: "ganjil",
      aktif: true,
      tanggalMulai: "2026-09-01",
      tanggalSelesai: "2027-01-31",
    })
    .onConflictDoNothing();

  // 3. Seed 7 Users
  const userIds: Record<string, string> = {};
  for (const account of accounts) {
    const existing = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, account.email))
      .limit(1);

    let uid: string | undefined = existing[0]?.id;
    if (!uid) {
      const created = await auth.api.signUpEmail({
        body: {
          name: account.name,
          email: account.email,
          password,
        },
      });
      uid = created.user?.id;
      console.log(`+ Created user: ${account.email} (${account.role})`);
    } else {
      console.log(`~ Exists user: ${account.email} (${account.role})`);
    }

    if (typeof uid === "string" && uid.length > 0) {
      const resolvedUid = uid;
      userIds[account.email] = resolvedUid;
      await db
        .update(user)
        .set({
          name: account.name,
          role: account.role,
          nidnNim: account.nidnNim,
          angkatan: account.angkatan,
          prodiId: account.prodiKode ? prodiMap[account.prodiKode] : null,
          emailVerified: true,
          aktif: true,
          updatedAt: new Date(),
        })
        .where(eq(user.id, resolvedUid));
    }
  }

  const auditorId = userIds["auditor@sipmi.com"];
  const dosen1Id = userIds["dosen1@sipmi.com"];
  const dosen2Id = userIds["dosen2@sipmi.com"];
  const mhs1Id = userIds["mahasiswa1@sipmi.com"];
  const mhs2Id = userIds["mahasiswa2@sipmi.com"];
  const adminId = userIds["admin@sipmi.com"];

  if (!auditorId || !dosen1Id || !dosen2Id || !mhs1Id || !mhs2Id || !adminId) {
    console.log("\n⚠️ Melewati seeding relasi karena sebagian ID akun tidak tersedia (DATABASE_URL mungkin belum diatur).");
    return;
  }

  // 4. Mata Kuliah
  await db
    .insert(mataKuliah)
    .values([
      {
        id: "mk-epid-101",
        kode: "EPID-101",
        nama: "Dasar Epidemiologi",
        sks: 3,
        semesterPaket: 1,
        prodiId: "prodi-kesmas",
      },
      {
        id: "mk-bios-204",
        kode: "BIOS-204",
        nama: "Biostatistika Terapan",
        sks: 3,
        semesterPaket: 3,
        prodiId: "prodi-kesmas",
      },
      {
        id: "mk-mdk-302",
        kode: "MDK-302",
        nama: "Manajemen Data Kesehatan",
        sks: 2,
        semesterPaket: 5,
        prodiId: "prodi-kesmas",
      },
      {
        id: "mk-gkm-210",
        kode: "GKM-210",
        nama: "Gizi Kesehatan Masyarakat",
        sks: 3,
        semesterPaket: 3,
        prodiId: "prodi-gizi",
      },
    ])
    .onConflictDoNothing();

  // 5. Kelas
  await db
    .insert(kelas)
    .values([
      {
        id: "kelas-1",
        mataKuliahId: "mk-epid-101",
        periodeAkademikId: "periode-2026-ganjil",
        dosenId: dosen1Id,
        namaKelas: "A",
        kuota: 45,
        jadwal: "Senin, 08.00 – 10.30 WIB",
        jumlahPertemuanRencana: 16,
      },
      {
        id: "kelas-2",
        mataKuliahId: "mk-bios-204",
        periodeAkademikId: "periode-2026-ganjil",
        dosenId: dosen1Id,
        namaKelas: "B",
        kuota: 40,
        jadwal: "Rabu, 13.00 – 15.30 WIB",
        jumlahPertemuanRencana: 16,
      },
      {
        id: "kelas-3",
        mataKuliahId: "mk-mdk-302",
        periodeAkademikId: "periode-2026-ganjil",
        dosenId: dosen1Id,
        namaKelas: "A",
        kuota: 35,
        jadwal: "Jumat, 09.30 – 11.10 WIB",
        jumlahPertemuanRencana: 16,
      },
      {
        id: "kelas-4",
        mataKuliahId: "mk-gkm-210",
        periodeAkademikId: "periode-2026-ganjil",
        dosenId: dosen2Id,
        namaKelas: "A",
        kuota: 40,
        jadwal: "Selasa, 10.00 – 12.30 WIB",
        jumlahPertemuanRencana: 16,
      },
    ])
    .onConflictDoNothing();

  // 6. Pendaftaran Kelas (2 Mahasiswa)
  await db
    .insert(pendaftaranKelas)
    .values([
      { id: "daftar-1", kelasId: "kelas-1", mahasiswaId: mhs1Id },
      { id: "daftar-2", kelasId: "kelas-2", mahasiswaId: mhs1Id },
      { id: "daftar-3", kelasId: "kelas-1", mahasiswaId: mhs2Id },
      { id: "daftar-4", kelasId: "kelas-4", mahasiswaId: mhs2Id },
    ])
    .onConflictDoNothing();

  // 7. Standar Mutu & Instrumen
  await db
    .insert(standarMutu)
    .values({
      id: "std-pemb-01",
      kode: "SPMI-PEMB-01",
      nama: "Standar Proses & Penilaian Pembelajaran",
      deskripsi: "Standar mutu pelaksanaan pembelajaran, RPS, absensi, dan evaluasi CPMK.",
      acuan: "SN-Dikti",
    })
    .onConflictDoNothing();

  await db
    .insert(instrumen)
    .values([
      {
        id: "ins-rps-01",
        standarId: "std-pemb-01",
        kode: "INS-RPS-01",
        kategori: "rps",
        pertanyaan:
          "Apakah dosen menyediakan RPS sesuai format terbaru dan memuat CPMK serta rencana evaluasi?",
        panduanBukti: "Dokumen RPS yang telah ditandatangani kaprodi.",
        bobot: 2,
        wajibBukti: true,
        urutan: 1,
      },
      {
        id: "ins-keh-01",
        standarId: "std-pemb-01",
        kode: "INS-KEH-01",
        kategori: "kehadiran",
        pertanyaan:
          "Apakah kehadiran dosen dan mahasiswa tercatat secara konsisten sesuai rencana pertemuan?",
        panduanBukti: "Rekap absensi dan berita acara perkuliahan.",
        bobot: 2,
        wajibBukti: true,
        urutan: 2,
      },
      {
        id: "ins-nil-01",
        standarId: "std-pemb-01",
        kode: "INS-NIL-01",
        kategori: "penilaian",
        pertanyaan:
          "Apakah rubrik penilaian tugas dan ujian tersedia serta diterapkan secara objektif?",
        panduanBukti: "Rubrik penilaian dan contoh lembar penilaian tugas mahasiswa.",
        bobot: 2,
        wajibBukti: true,
        urutan: 3,
      },
      {
        id: "ins-pel-01",
        standarId: "std-pemb-01",
        kode: "INS-PEL-01",
        kategori: "pelaksanaan",
        pertanyaan:
          "Apakah materi pembelajaran tersedia dan selaras dengan pokok bahasan di RPS?",
        panduanBukti: "Modul, slide presentasi, atau bahan ajar di LMS.",
        bobot: 2,
        wajibBukti: false,
        urutan: 4,
      },
    ])
    .onConflictDoNothing();

  // 8. Periode Audit & Audit
  await db
    .insert(periodeAudit)
    .values({
      id: "pa-2026-ganjil",
      nama: "AMI Ganjil 2026/2027",
      periodeAkademikId: "periode-2026-ganjil",
      tanggalMulai: "2026-11-10",
      tanggalSelesai: "2026-12-31",
      batasTindakanKorektifHari: 14,
      status: "berjalan",
      dibuatOleh: adminId,
    })
    .onConflictDoNothing();

  await db
    .insert(audit)
    .values([
      {
        id: "audit-1",
        periodeAuditId: "pa-2026-ganjil",
        kelasId: "kelas-1",
        auditorId,
        tanggalAudit: "2026-11-18",
        status: "selesai",
        skor: 75,
        kesimpulan:
          "Pelaksanaan pembelajaran berjalan baik dan RPS tersedia lengkap. Perlu rubrik penilaian tugas.",
      },
      {
        id: "audit-2",
        periodeAuditId: "pa-2026-ganjil",
        kelasId: "kelas-2",
        auditorId,
        tanggalAudit: "2026-11-25",
        status: "berjalan",
        skor: 83.3,
        kesimpulan: "Dokumentasi nilai UTS menunggu verifikasi akhir auditor.",
      },
      {
        id: "audit-3",
        periodeAuditId: "pa-2026-ganjil",
        kelasId: "kelas-3",
        auditorId,
        tanggalAudit: "2026-12-28",
        status: "dijadwalkan",
      },
      {
        id: "audit-4",
        periodeAuditId: "pa-2026-ganjil",
        kelasId: "kelas-4",
        auditorId,
        tanggalAudit: "2026-12-02",
        status: "berjalan",
        skor: 88,
        kesimpulan: "RPS dan bahan ajar lengkap, monitoring absensi berjalan tertib.",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(auditItem)
    .values([
      {
        id: "item-1-1",
        auditId: "audit-1",
        instrumenId: "ins-rps-01",
        kodeInstrumen: "INS-RPS-01",
        pertanyaanSnapshot:
          "Apakah dosen menyediakan RPS sesuai format terbaru dan memuat CPMK serta rencana evaluasi?",
        bobotSnapshot: 2,
        hasil: "sesuai" as const,
        catatan: "RPS lengkap dan CPMK terpetakan jelas.",
        dinilaiOleh: auditorId,
      },
      {
        id: "item-1-2",
        auditId: "audit-1",
        instrumenId: "ins-keh-01",
        kodeInstrumen: "INS-KEH-01",
        pertanyaanSnapshot:
          "Apakah kehadiran dosen dan mahasiswa tercatat secara konsisten sesuai rencana pertemuan?",
        bobotSnapshot: 2,
        hasil: "observasi" as const,
        catatan: "Berita acara pertemuan 9-12 belum diunggah.",
        dinilaiOleh: auditorId,
      },
      {
        id: "item-1-3",
        auditId: "audit-1",
        instrumenId: "ins-nil-01",
        kodeInstrumen: "INS-NIL-01",
        pertanyaanSnapshot:
          "Apakah rubrik penilaian tugas dan ujian tersedia serta diterapkan secara objektif?",
        bobotSnapshot: 2,
        hasil: "tidak_sesuai" as const,
        catatan: "Rubrik penilaian tugas kelompok belum tersedia.",
        dinilaiOleh: auditorId,
      },
      {
        id: "item-1-4",
        auditId: "audit-1",
        instrumenId: "ins-pel-01",
        kodeInstrumen: "INS-PEL-01",
        pertanyaanSnapshot:
          "Apakah materi pembelajaran tersedia dan selaras dengan pokok bahasan di RPS?",
        bobotSnapshot: 2,
        hasil: "sesuai" as const,
        catatan: "Materi pertemuan 1-10 lengkap.",
        dinilaiOleh: auditorId,
      },
    ])
    .onConflictDoNothing();

  // 9. Temuan, Tindakan Korektif, Bukti, Verifikasi
  await db
    .insert(temuan)
    .values([
      {
        id: "temuan-1",
        kode: "TMN-2026-0001",
        auditId: "audit-1",
        auditItemId: "item-1-3",
        kategori: "mayor",
        deskripsi: "Rubrik penilaian tugas kelompok belum tersedia pada arsip bukti.",
        rekomendasi: "Susun rubrik penilaian analitik lengkap sesuai bobot RPS.",
        status: "terbuka",
        tenggat: "2026-12-30",
        dibuatOleh: auditorId,
      },
      {
        id: "temuan-2",
        kode: "TMN-2026-0002",
        auditId: "audit-1",
        auditItemId: "item-1-2",
        kategori: "minor",
        deskripsi: "Berita acara perkuliahan pertemuan 9-12 belum diunggah.",
        rekomendasi: "Unggah berita acara bertanda tangan perwakilan mahasiswa.",
        status: "dalam_perbaikan",
        tenggat: "2026-12-28",
        dibuatOleh: auditorId,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(tindakanKorektif)
    .values({
      id: "tindakan-1",
      temuanId: "temuan-2",
      akarMasalah: "Berita acara pertemuan 9-12 masih berbentuk arsip cetak.",
      koreksi: "Memindai dan mengunggah berita acara pertemuan 9-12 ke sistem.",
      tindakanPencegahan: "Digitalisasi berita acara setiap pekan setelah kuliah.",
      catatanPelaksanaan: "",
      penanggungJawabId: dosen1Id,
      batasWaktu: "2026-12-27",
      status: "disetujui",
      catatanPersetujuan: "Rencana jelas. Silakan laksanakan dan unggah bukti.",
      riwayatJson: [
        {
          id: "rw-1-1",
          waktu: new Date().toISOString(),
          aktor: "Dr. Hendra Wijaya, M.Kom.",
          peran: "dosen",
          aksi: "Mengajukan tindakan korektif",
          statusBaru: "diajukan",
          catatan: "Menunggu persetujuan auditor.",
        },
      ],
    })
    .onConflictDoNothing();

  await db
    .insert(bukti)
    .values([
      {
        id: "bukti-1",
        kelasId: "kelas-1",
        auditItemId: "item-1-1",
        kategoriBukti: "pembelajaran",
        tipe: "rps" as const,
        namaFile: "RPS-EPID101-KelasA-2026.pdf",
        url: "/api/bukti/bukti-1",
        isExternalLink: false,
        mimeType: "application/pdf",
        ukuranByte: 428192,
        keterangan: "RPS final yang telah disahkan Kaprodi.",
        diunggahOleh: dosen1Id,
      },
      {
        id: "bukti-2",
        kelasId: "kelas-1",
        auditItemId: "item-1-2",
        kategoriBukti: "pembelajaran",
        tipe: "absensi" as const,
        namaFile: "Rekap-Absensi-EPID101-P1-P10.xlsx",
        url: "/api/bukti/bukti-2",
        isExternalLink: false,
        mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ukuranByte: 194560,
        keterangan: "Rekap kehadiran mahasiswa pertemuan 1-10.",
        diunggahOleh: dosen1Id,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(verifikasi)
    .values({
      id: "ver-1",
      tindakanId: "tindakan-1",
      verifikatorId: auditorId,
      hasil: "belum_efektif",
      catatan: "Menunggu unggahan berita acara pertemuan 9-12 yang bertanda tangan.",
    })
    .onConflictDoNothing();

  console.log("\n✅ SIPMI seeding completed (7 accounts + academic & audit data)!");
}

seedAll().catch((error) => {
  console.error("SIPMI seeding failed:", error);
  process.exitCode = 1;
});
