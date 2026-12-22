/**
 * Script seeder mandiri untuk SIPMI (7 akun Firebase Auth + profil Firestore + data awal akademik).
 *
 * Cara menjalankan di komputer lokal (VS Code):
 *   1. Install firebase-admin secara lokal (opsional, cukup sekali):
 *        npm install --no-save firebase-admin
 *   2. Unduh Service Account JSON dari Firebase Console:
 *        Project Settings (gen-lang-client-0877438367) -> Service accounts -> Generate new private key
 *   3. Jalankan script dengan env var (JANGAN commit file service account ke Git!):
 *        GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json \
 *        SEED_DEFAULT_PASSWORD="PasswordKuat123!" \
 *        node scripts/seed-firebase.mjs
 *
 * Catatan: Peran "pengawas" dipetakan ke role "pimpinan" sesuai skema SIPMI & firestore.rules.
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const seedPassword = process.env.SEED_DEFAULT_PASSWORD;
if (!seedPassword || seedPassword.length < 6) {
  console.error(
    "ERROR: Set env var SEED_DEFAULT_PASSWORD (minimal 6 karakter) sebelum menjalankan seeder.",
  );
  process.exit(1);
}

const credsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!credsPath || !fs.existsSync(credsPath)) {
  console.error(
    "ERROR: Set env var GOOGLE_APPLICATION_CREDENTIALS ke path file serviceAccountKey.json yang valid.",
  );
  process.exit(1);
}

const { initializeApp, cert } = await import("firebase-admin/app");
const { getAuth } = await import("firebase-admin/auth");
const { getFirestore, FieldValue } = await import("firebase-admin/firestore");

const configPath = path.resolve("firebase-applet-config.json");
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
const serviceAccount = JSON.parse(fs.readFileSync(credsPath, "utf8"));

const app = initializeApp({
  credential: cert(serviceAccount),
  projectId: firebaseConfig.projectId,
});

const adminAuth = getAuth(app);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const SEED_ACCOUNTS = [
  {
    key: "admin",
    name: "Administrator SIPMI",
    email: "admin@sipmi.local",
    role: "admin",
    nidnNim: "ADM-001",
    prodiId: "prodi-kesmas",
    prodiNama: "Kesehatan Masyarakat",
  },
  {
    key: "auditor",
    name: "Dr. Rina Auditor",
    email: "auditor@sipmi.local",
    role: "auditor",
    nidnNim: "AUD-001",
    prodiId: "prodi-kesmas",
    prodiNama: "Kesehatan Masyarakat",
  },
  {
    key: "dosen1",
    name: "Dr. Budi Santoso",
    email: "dosen1@sipmi.local",
    role: "dosen",
    nidnNim: "0012058501",
    prodiId: "prodi-kesmas",
    prodiNama: "Kesehatan Masyarakat",
  },
  {
    key: "dosen2",
    name: "Siti Rahmawati, M.Kes.",
    email: "dosen2@sipmi.local",
    role: "dosen",
    nidnNim: "0024089002",
    prodiId: "prodi-gizi",
    prodiNama: "Gizi",
  },
  {
    key: "mahasiswa1",
    name: "Andi Pratama",
    email: "mahasiswa1@sipmi.local",
    role: "mahasiswa",
    nidnNim: "230101001",
    angkatan: 2023,
    prodiId: "prodi-kesmas",
    prodiNama: "Kesehatan Masyarakat",
  },
  {
    key: "mahasiswa2",
    name: "Nadia Putri",
    email: "mahasiswa2@sipmi.local",
    role: "mahasiswa",
    nidnNim: "230101002",
    angkatan: 2023,
    prodiId: "prodi-gizi",
    prodiNama: "Gizi",
  },
  {
    key: "pengawas",
    name: "Prof. Hendra Pengawas",
    email: "pengawas@sipmi.local",
    role: "pimpinan",
    nidnNim: "PGW-001",
    prodiId: "prodi-kesmas",
    prodiNama: "Kesehatan Masyarakat",
  },
];

async function ensureAuthUser(acc) {
  try {
    const existing = await adminAuth.getUserByEmail(acc.email);
    await adminAuth.updateUser(existing.uid, {
      displayName: acc.name,
      password: seedPassword,
      emailVerified: true,
      disabled: false,
    });
    return existing.uid;
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "auth/user-not-found") {
      const created = await adminAuth.createUser({
        email: acc.email,
        password: seedPassword,
        displayName: acc.name,
        emailVerified: true,
      });
      return created.uid;
    }
    throw err;
  }
}

async function main() {
  console.log(
    `Menyinkronkan 7 akun ke project ${firebaseConfig.projectId} (db: ${firebaseConfig.firestoreDatabaseId})...`,
  );

  const uidMap = {};
  for (const acc of SEED_ACCOUNTS) {
    const uid = await ensureAuthUser(acc);
    uidMap[acc.key] = uid;

    const batch = db.batch();
    const pubData = {
      uid,
      name: acc.name,
      role: acc.role,
      prodiId: acc.prodiId,
      prodiNama: acc.prodiNama,
      aktif: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (acc.angkatan) pubData.angkatan = acc.angkatan;

    batch.set(db.collection("users").doc(uid), pubData);
    batch.set(
      db.collection("users").doc(uid).collection("private").doc("info"),
      {
        uid,
        email: acc.email,
        nidnNim: acc.nidnNim,
        updatedAt: FieldValue.serverTimestamp(),
      },
    );

    if (acc.role === "admin") {
      batch.set(db.collection("admins").doc(uid), {
        uid,
        grantedAt: FieldValue.serverTimestamp(),
      });
    }

    await batch.commit();
    console.log(`  OK  ${acc.role.padEnd(10)} ${acc.email} (${uid})`);
  }

  // Data akademik dasar yang terhubung langsung ke UID 2 dosen & 2 mahasiswa
  const dataBatch = db.batch();

  dataBatch.set(db.collection("prodi").doc("prodi-kesmas"), {
    kode: "KESMAS",
    nama: "Kesehatan Masyarakat",
    fakultas: "Fakultas Ilmu Kesehatan",
    jenjang: "S1",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  dataBatch.set(db.collection("prodi").doc("prodi-gizi"), {
    kode: "GIZI",
    nama: "Gizi",
    fakultas: "Fakultas Ilmu Kesehatan",
    jenjang: "S1",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  dataBatch.set(db.collection("periode_akademik").doc("periode-2026-ganjil"), {
    tahun: "2026/2027",
    semester: "ganjil",
    aktif: true,
    tanggalMulai: "2026-09-01",
    tanggalSelesai: "2027-01-31",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  dataBatch.set(db.collection("mata_kuliah").doc("mk-epid-101"), {
    kode: "EPID-101",
    nama: "Dasar Epidemiologi",
    sks: 3,
    semesterPaket: 1,
    prodiId: "prodi-kesmas",
    prodiNama: "Kesehatan Masyarakat",
    aktif: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  dataBatch.set(db.collection("mata_kuliah").doc("mk-gizi-201"), {
    kode: "GIZI-201",
    nama: "Ilmu Gizi Dasar",
    sks: 3,
    semesterPaket: 3,
    prodiId: "prodi-gizi",
    prodiNama: "Gizi",
    aktif: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  dataBatch.set(db.collection("kelas").doc("kelas-epid-a"), {
    mataKuliahId: "mk-epid-101",
    kodeMK: "EPID-101",
    namaMK: "Dasar Epidemiologi",
    sks: 3,
    periodeAkademikId: "periode-2026-ganjil",
    tahunAkademik: "2026/2027",
    semester: "ganjil",
    prodiId: "prodi-kesmas",
    prodiNama: "Kesehatan Masyarakat",
    namaKelas: "A",
    kuota: 40,
    jadwal: "Senin 08:00–10:30",
    jumlahPertemuanRencana: 16,
    dosenId: uidMap.dosen1,
    dosenNama: "Dr. Budi Santoso",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  dataBatch.set(db.collection("kelas").doc("kelas-gizi-a"), {
    mataKuliahId: "mk-gizi-201",
    kodeMK: "GIZI-201",
    namaMK: "Ilmu Gizi Dasar",
    sks: 3,
    periodeAkademikId: "periode-2026-ganjil",
    tahunAkademik: "2026/2027",
    semester: "ganjil",
    prodiId: "prodi-gizi",
    prodiNama: "Gizi",
    namaKelas: "A",
    kuota: 40,
    jadwal: "Selasa 10:00–12:30",
    jumlahPertemuanRencana: 16,
    dosenId: uidMap.dosen2,
    dosenNama: "Siti Rahmawati, M.Kes.",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  const enrollments = [
    { kelasId: "kelas-epid-a", mhsKey: "mahasiswa1", nama: "Andi Pratama" },
    { kelasId: "kelas-gizi-a", mhsKey: "mahasiswa1", nama: "Andi Pratama" },
    { kelasId: "kelas-epid-a", mhsKey: "mahasiswa2", nama: "Nadia Putri" },
    { kelasId: "kelas-gizi-a", mhsKey: "mahasiswa2", nama: "Nadia Putri" },
  ];
  for (const en of enrollments) {
    const mhsUid = uidMap[en.mhsKey];
    dataBatch.set(
      db.collection("pendaftaran_kelas").doc(`${en.kelasId}__${mhsUid}`),
      {
        kelasId: en.kelasId,
        mahasiswaId: mhsUid,
        mahasiswaNama: en.nama,
        createdAt: FieldValue.serverTimestamp(),
      },
    );
  }

  dataBatch.set(db.collection("standar_mutu").doc("std-pemb-01"), {
    kode: "SPMI-PEMB-01",
    nama: "Standar Proses & Penilaian Pembelajaran",
    deskripsi: "Acuan pelaksanaan RPS, kehadiran, dan penilaian CPMK.",
    acuan: "SN-Dikti",
    aktif: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  const instrumenSeed = [
    {
      id: "ins-rps-01",
      kode: "INS-RPS-01",
      kategori: "rps",
      pertanyaan: "Apakah dosen menyediakan RPS sesuai format terbaru dan memuat CPMK?",
      panduanBukti: "Dokumen RPS bertandatangan kaprodi.",
      bobot: 2,
      urutan: 1,
    },
    {
      id: "ins-keh-01",
      kode: "INS-KEH-01",
      kategori: "kehadiran",
      pertanyaan: "Apakah kehadiran dosen dan mahasiswa tercatat sesuai rencana pertemuan?",
      panduanBukti: "Rekap absensi dan berita acara perkuliahan.",
      bobot: 2,
      urutan: 2,
    },
    {
      id: "ins-nil-01",
      kode: "INS-NIL-01",
      kategori: "penilaian",
      pertanyaan: "Apakah rubrik penilaian tugas dan ujian tersedia serta objektif?",
      panduanBukti: "Rubrik penilaian dan contoh lembar nilai.",
      bobot: 2,
      urutan: 3,
    },
  ];
  for (const ins of instrumenSeed) {
    dataBatch.set(db.collection("instrumen").doc(ins.id), {
      standarId: "std-pemb-01",
      standarKode: "SPMI-PEMB-01",
      kode: ins.kode,
      kategori: ins.kategori,
      pertanyaan: ins.pertanyaan,
      panduanBukti: ins.panduanBukti,
      bobot: ins.bobot,
      wajibBukti: true,
      urutan: ins.urutan,
      aktif: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  dataBatch.set(db.collection("periode_audit").doc("pa-2026-ganjil"), {
    nama: "AMI Ganjil 2026/2027",
    periodeAkademikId: "periode-2026-ganjil",
    tanggalMulai: "2026-11-10",
    tanggalSelesai: "2026-12-31",
    batasTindakanKorektifHari: 14,
    status: "draft",
    dibuatOleh: uidMap.admin,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  dataBatch.set(db.collection("settings").doc("seed_meta"), {
    seeded: true,
    seededBy: uidMap.admin,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await dataBatch.commit();
  console.log("Selesai! 7 akun dan data awal akademik berhasil disinkronkan.");
}

main().catch((err) => {
  console.error("Gagal menjalankan seeder:", err);
  process.exit(1);
});
