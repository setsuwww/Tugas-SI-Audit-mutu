# FLOW.md
# Sistem Informasi Audit Mutu Pembelajaran Perkuliahan

# Security Spec — SIPMI Full Firestore Migration

## Phase 0: Data Invariants
1. **Identitas Utama = Firebase UID**: Setiap dokumen `/users/{userId}` harus memiliki `uid == userId`, dan hanya email terverifikasi (`email_verified == true`) yang boleh menulis atau membaca data terproteksi.
2. **Pemisahan PII**: Email, NIDN/NIM, dan telepon disimpan di `/users/{userId}/private/info` yang hanya dapat diakses pemilik akun atau admin.
3. **Anti Eskalasi Hak Akses**: Pengguna baru hanya dapat membuat profil sendiri dengan `role == 'mahasiswa'` dan `aktif == true`. Hanya admin yang dapat mengubah `role` atau `aktif`.
4. **Pemisahan Peran Mutu (Audit Independence)**:
   - Dosen tidak dapat mengubah skor/kesimpulan `audit`, `audit_item`, maupun membuat `verifikasi` atas tindakannya sendiri (`verifikatorId != dosenId`).
   - Status terminal (`audit.status == 'selesai'`, `temuan.status == 'ditutup'`) terkunci dari modifikasi non-admin.
5. **Satu Evaluasi per Mahasiswa per Kelas**: Dokumen `evaluasi_mahasiswa` memakai ID deterministik `${kelasId}__${mahasiswaId}`.
6. **Jejak Aktivitas Append-Only**: `log_aktivitas` tidak dapat diedit atau dihapus dari client SDK.

## Dirty Dozen Payloads (Harus PERMISSION_DENIED)
1. Pengguna baru membuat `/users/{uid}` dengan `role: "admin"`.
2. Pengguna biasa mengubah `role` atau `aktif` miliknya sendiri.
3. Pengguna non-owner membaca `/users/{otherUid}/private/info`.
4. Akun dengan `email_verified: false` menulis ke `prodi`, `bukti`, atau `tindakan_korektif`.
5. Ghost field `isSuperAdmin: true` disisipkan ke `users/{uid}` atau `audit/{id}`.
6. Document ID tidak valid (`../hack` atau >128 karakter) pada koleksi mana pun.
7. Dosen mengubah `skor` atau `status` pada dokumen `audit/{id}`.
8. Dosen membuat dokumen `verifikasi` dengan `verifikatorId == dosenId`.
9. Mahasiswa membuat `bukti` atau `temuan` atas kelas milik dosen.
10. Pengguna menimpa timestamp `createdAt` dengan nilai klien (bukan `request.time`).
11. Auditor memodifikasi `temuan` yang sudah berstatus `ditutup`.
12. Pengguna mengedit atau menghapus dokumen di `log_aktivitas`.

## 1. Gambaran Umum Aplikasi

Aplikasi ini merupakan **Sistem Informasi Audit Mutu Pembelajaran Perkuliahan** yang digunakan untuk membantu perguruan tinggi melaksanakan audit internal terhadap kualitas proses pembelajaran pada setiap kelas perkuliahan.

Tujuan utama aplikasi:

1. Memastikan proses pembelajaran berjalan sesuai standar mutu perguruan tinggi.
2. Memudahkan pelaksanaan audit pembelajaran secara terstruktur dan terdokumentasi.
3. Mengidentifikasi ketidaksesuaian atau permasalahan dalam proses pembelajaran.
4. Memastikan dosen melakukan tindakan korektif terhadap temuan audit.
5. Memastikan tindakan perbaikan benar-benar efektif melalui verifikasi auditor.
6. Menyediakan laporan hasil audit dan evaluasi mutu pembelajaran bagi pimpinan.

Aplikasi ini bukan sekadar aplikasi pengisian checklist. Sistem harus mengelola seluruh siklus audit, mulai dari persiapan, pelaksanaan, penemuan masalah, perbaikan, verifikasi, hingga pelaporan.

### Konsep utama

Objek yang diaudit adalah **kelas perkuliahan**, bukan sekadar mata kuliah.

Satu mata kuliah dapat memiliki beberapa kelas. Setiap kelas memiliki dosen pengampu dan berada dalam suatu periode akademik.

Contoh:

- Mata kuliah: Dasar Epidemiologi
- Periode akademik: 2026/2027 Ganjil
- Kelas: A
- Dosen pengampu: Dosen X

Kelas tersebut menjadi satu objek audit tersendiri.

---

## 2. Pengguna dan Hak Akses

Sistem memiliki lima role utama.

### 2.1 Admin

Admin bertanggung jawab terhadap konfigurasi dan pengelolaan sistem audit.

Hak akses:

- Mengelola akun pengguna.
- Mengelola program studi.
- Mengelola mata kuliah.
- Mengelola periode akademik.
- Mengelola kelas perkuliahan.
- Mengelola standar mutu.
- Mengelola instrumen audit.
- Membuat periode audit.
- Menentukan auditor untuk setiap kelas.
- Membuat penugasan audit secara massal.
- Melihat seluruh data audit.
- Memantau progres pelaksanaan audit.
- Melihat laporan dan aktivitas sistem.

Admin tidak menggantikan tugas auditor dalam memberikan penilaian atau melakukan verifikasi.

### 2.2 Auditor

Auditor merupakan pihak yang bertugas melakukan pemeriksaan terhadap proses pembelajaran.

Hak akses:

- Melihat daftar audit yang ditugaskan kepadanya.
- Melihat informasi kelas dan dosen pengampu.
- Memeriksa bukti pembelajaran.
- Mengisi checklist instrumen audit.
- Memberikan hasil penilaian.
- Menambahkan catatan audit.
- Membuat temuan audit.
- Menentukan kategori temuan.
- Meninjau pengajuan tindakan korektif.
- Menyetujui atau menolak tindakan korektif.
- Melakukan verifikasi bukti perbaikan.
- Menentukan apakah perbaikan efektif atau belum efektif.
- Menutup temuan apabila perbaikan telah dinyatakan efektif.

Aturan penting:

Auditor tidak boleh melakukan audit terhadap kelas yang diajar atau diampunya sendiri.

### 2.3 Dosen

Dosen merupakan pihak yang menjadi objek pemeriksaan sekaligus penanggung jawab perbaikan terhadap temuan audit pada kelas yang diampunya.

Hak akses:

- Melihat kelas yang diampunya.
- Mengunggah bukti pembelajaran.
- Melihat hasil audit pada kelasnya.
- Melihat temuan auditor.
- Membuat rencana tindakan korektif.
- Mengajukan tindakan korektif.
- Melaksanakan tindakan perbaikan.
- Mengunggah bukti perbaikan.
- Melihat status dan riwayat tindakan korektif.

Dosen tidak dapat mengubah hasil penilaian auditor maupun memverifikasi perbaikannya sendiri.

### 2.4 Mahasiswa

Mahasiswa berperan sebagai pemberi evaluasi terhadap proses pembelajaran yang mereka ikuti.

Hak akses:

- Melihat kelas yang diikuti.
- Mengisi evaluasi pembelajaran.
- Memberikan penilaian terhadap proses pembelajaran.
- Mengirimkan evaluasi untuk kelas yang diikuti.
- Melihat status pengiriman evaluasi apabila fitur tersebut disediakan.

Aturan penting:

- Mahasiswa hanya boleh mengevaluasi kelas tempat mereka terdaftar.
- Mahasiswa hanya dapat mengirimkan satu evaluasi untuk setiap kelas sesuai ketentuan sistem.
- Mahasiswa tidak memiliki akses untuk mengubah data audit atau tindakan korektif.

### 2.5 Pimpinan

Pimpinan memiliki akses untuk memantau mutu pembelajaran dan hasil pelaksanaan audit.

Hak akses:

- Melihat dashboard mutu pembelajaran.
- Melihat statistik pelaksanaan audit.
- Melihat hasil penilaian audit.
- Melihat daftar temuan.
- Memantau tindakan korektif.
- Melihat hasil verifikasi.
- Melihat laporan audit per kelas.
- Melihat laporan berdasarkan periode akademik.
- Melihat rekapitulasi mutu pembelajaran.

Pimpinan memiliki akses baca saja dan tidak melakukan perubahan data operasional audit.

---

## 3. Alur Utama Sistem

Sistem mengikuti siklus audit mutu pembelajaran:

**Persiapan → Penugasan Audit → Pengumpulan Bukti → Pelaksanaan Audit → Temuan → Tindakan Korektif → Verifikasi → Pelaporan.**

### Diagram alur utama

```mermaid
flowchart TD
    A["Admin mengelola data akademik"] --> B["Admin mengelola standar mutu"]
    B --> C["Admin mengelola instrumen audit"]
    C --> D["Admin membuat periode audit"]
    D --> E["Admin menentukan auditor"]
    E --> F["Generate audit untuk seluruh kelas"]
    F --> G["Dosen mengunggah bukti pembelajaran"]
    G --> H["Auditor melakukan pemeriksaan"]
    H --> I["Auditor mengisi checklist"]
    I --> J{"Ada ketidaksesuaian?"}
    J -->|Tidak| K["Penyelesaian audit"]
    J -->|Ya| L["Auditor membuat temuan"]
    L --> M["Dosen membuat tindakan korektif"]
    M --> N["Auditor meninjau tindakan"]
    N --> O["Dosen melaksanakan perbaikan"]
    O --> P["Dosen mengunggah bukti perbaikan"]
    P --> Q["Auditor melakukan verifikasi"]
    Q --> R{"Perbaikan efektif?"}
    R -->|Belum| M
    R -->|Ya| S["Temuan ditutup"]
    K --> T["Laporan audit"]
    S --> T
    T --> U["Pimpinan memantau mutu pembelajaran"]
```

---

## 4. Detail Alur Setiap Proses

### 4.1 Persiapan Data Akademik

Sebelum audit dilaksanakan, admin memastikan data akademik sudah tersedia.

Data yang diperlukan:

1. Pengguna.
2. Program studi.
3. Mata kuliah.
4. Periode akademik.
5. Kelas perkuliahan.
6. Dosen pengampu.
7. Data mahasiswa dan keikutsertaan mahasiswa dalam kelas.

Hubungan data:

- Mata kuliah dapat memiliki banyak kelas.
- Satu kelas berada dalam satu periode akademik.
- Satu kelas memiliki dosen pengampu.
- Satu kelas dapat memiliki banyak mahasiswa.

Data kelas menjadi dasar pembentukan objek audit.

### 4.2 Pengelolaan Standar Mutu

Admin membuat standar mutu yang menjadi acuan pemeriksaan kualitas pembelajaran.

Contoh:

- Standar Audit Mata Kuliah.
- Standar Pelaksanaan Pembelajaran.
- Standar Evaluasi Pembelajaran.

Informasi standar meliputi:

- Kode standar.
- Nama standar.
- Deskripsi.
- Acuan.
- Status aktif.

Standar mutu dapat memiliki banyak instrumen.

Standar yang tidak aktif tidak seharusnya digunakan untuk pembentukan checklist audit baru.

### 4.3 Pengelolaan Instrumen Audit

Instrumen merupakan butir pertanyaan atau indikator yang digunakan auditor untuk menilai kesesuaian proses pembelajaran.

Contoh:

- Apakah dosen menyediakan RPS?
- Apakah proses pembelajaran dilaksanakan sesuai RPS?
- Apakah kehadiran dosen tercatat?
- Apakah penilaian mahasiswa dilakukan sesuai ketentuan?
- Apakah evaluasi pembelajaran dilaksanakan?

Informasi instrumen:

- Standar mutu.
- Kode instrumen.
- Kategori.
- Pertanyaan.
- Panduan bukti.
- Bobot.
- Status wajib bukti.
- Urutan.
- Status aktif.

Kategori instrumen dapat berupa:

- RPS.
- Pelaksanaan.
- Kehadiran.
- Penilaian.
- Evaluasi.
- Lainnya.

Instrumen aktif digunakan sebagai checklist untuk audit yang baru dibuat.

Setiap instrumen yang sudah digunakan dalam audit harus tetap dapat ditelusuri. Penghapusan instrumen yang telah direferensikan oleh audit perlu dicegah. Penonaktifan lebih disarankan.

### 4.4 Pembuatan Periode Audit

Admin membuat periode audit berdasarkan periode akademik.

Informasi periode audit:

- Nama periode audit.
- Periode akademik.
- Tanggal mulai.
- Tanggal selesai.
- Batas waktu tindakan korektif dalam hari.
- Catatan.
- Status periode.

Status periode audit:

- `draft`
- `berjalan`
- `selesai`
- `ditutup`

Ketentuan:

- Periode draft dapat dipersiapkan.
- Periode berjalan digunakan untuk pelaksanaan audit.
- Periode selesai menandakan pelaksanaan audit telah diselesaikan.
- Periode ditutup menandakan periode sudah tidak menerima proses operasional baru.

### 4.5 Penugasan Auditor dan Generate Audit Massal

Admin menentukan auditor untuk setiap kelas dalam periode akademik yang dipilih.

Sistem kemudian membuat audit secara massal.

Ketentuan generate:

1. Mengambil seluruh kelas dalam periode akademik terkait.
2. Setiap kelas harus memiliki auditor.
3. Auditor harus merupakan pengguna aktif dengan role auditor.
4. Auditor tidak boleh menjadi dosen pengampu kelas yang diaudit.
5. Satu kelas hanya memiliki satu audit dalam satu periode audit.
6. Sistem mengambil seluruh instrumen aktif dari standar yang aktif.
7. Sistem membuat satu record audit untuk setiap kelas.
8. Sistem membuat checklist audit berdasarkan instrumen aktif untuk setiap audit.
9. Sistem menyimpan snapshot kode, pertanyaan, dan bobot instrumen pada checklist agar riwayat audit tetap konsisten ketika instrumen berubah.
10. Sistem mengubah status periode menjadi berjalan.
11. Sistem mencatat aktivitas generate audit.

Contoh:

Terdapat:
- 2 kelas.
- 1 auditor atau beberapa auditor.
- 5 instrumen aktif.

Hasil:
- 2 record audit.
- 10 record audit_item.

Rumus:

`Jumlah audit_item = Jumlah audit × Jumlah instrumen aktif`

Proses pembuatan audit dan checklist harus dilakukan dalam satu transaksi database agar tidak terjadi data audit tanpa checklist atau sebaliknya.

### 4.6 Pengumpulan Bukti oleh Dosen

Dosen mengunggah dokumen yang diperlukan untuk mendukung pemeriksaan auditor.

Contoh bukti:

- RPS.
- Absensi.
- Daftar nilai.
- Materi pembelajaran.
- Soal ujian.
- Berita acara.
- Bukti lainnya.

Bukti dihubungkan dengan kelas dan/atau audit sesuai desain relasi database.

Auditor menggunakan bukti tersebut untuk melakukan pemeriksaan.

Bukti harus dapat ditelusuri, termasuk informasi pengunggah, waktu pengunggahan, jenis bukti, dan file yang disimpan.

### 4.7 Pelaksanaan Audit oleh Auditor

Auditor membuka audit yang menjadi tanggung jawabnya.

Auditor memeriksa setiap instrumen checklist berdasarkan bukti dan kondisi pembelajaran.

Hasil checklist:

- `belum_dinilai`: belum diperiksa.
- `sesuai`: memenuhi standar.
- `tidak_sesuai`: tidak memenuhi standar.
- `observasi`: terdapat hal yang perlu diperhatikan.
- `tidak_berlaku`: indikator tidak relevan untuk kelas tersebut.

Auditor dapat menambahkan catatan pada setiap instrumen.

Setiap penilaian harus menyimpan identitas penilai dan waktu penilaian.

Sistem menghitung skor audit berdasarkan bobot instrumen dan hasil penilaian sesuai formula yang ditetapkan.

Instrumen yang tidak berlaku harus ditangani sesuai aturan perhitungan skor dan tidak boleh dianggap otomatis sebagai ketidaksesuaian.

### 4.8 Pembuatan Temuan Audit

Jika auditor menemukan ketidaksesuaian, auditor membuat temuan.

Temuan harus berkaitan dengan audit dan, apabila berasal dari checklist tertentu, dapat ditelusuri ke instrumen yang bersangkutan.

Informasi temuan:

- Kode temuan.
- Audit terkait.
- Instrumen terkait jika ada.
- Deskripsi temuan.
- Kategori.
- Bukti pendukung.
- Tenggat tindakan korektif.
- Status temuan.

Kategori temuan:

- `mayor`
- `minor`
- `observasi`

Kode temuan dan tenggat ditentukan oleh sistem, bukan diisi secara bebas oleh pengguna.

Status temuan:

- `terbuka`
- `menunggu_tindakan`
- `dalam_perbaikan`
- `menunggu_verifikasi`
- `ditutup`

Temuan menjadi dasar dosen untuk melakukan tindakan korektif.

### 4.9 Tindakan Korektif oleh Dosen

Tindakan korektif merupakan rencana dan pelaksanaan perbaikan yang dibuat dosen untuk menyelesaikan temuan audit.

#### Prasyarat (Apa yang Harus Dibuat Dulu Sebelum Membuat Tindakan Korektif)

Dosen **tidak dapat** membuat tindakan korektif jika belum ada **Temuan Audit**. Urutan prasyaratnya:

1. **Admin** menyiapkan data master (pengguna, prodi, periode akademik aktif, mata kuliah, kelas dengan dosen pengampu, standar mutu aktif, instrumen aktif, dan periode audit).
2. **Admin** menjalankan **Generate Audit Massal** di menu **Audit** dan menugaskan auditor untuk kelas terkait (auditor tidak boleh dosen pengampu kelas tersebut).
3. **Dosen** (disarankan) mengunggah tautan bukti pembelajaran di menu **Kelas & Bukti**.
4. **Auditor** membuka menu **Audit**, menilai checklist kelas, lalu mengisi form **Catat Temuan Baru** dan menekan **Buat Temuan**.
5. Setelah temuan dibuat, temuan tersebut otomatis muncul di menu **Temuan Auditor** milik Dosen (`/dashboard/dosen/temuan`).

#### Cara Membuat Tindakan Korektif Langkah demi Langkah (4 Tahap)

##### Tahap 1 — Dosen Membuat & Mengajukan Rencana Perbaikan
1. Login sebagai **Dosen**.
2. Buka menu **Temuan Auditor** (`/dashboard/dosen/temuan`).
3. Pada temuan yang berstatus terbuka (belum memiliki rencana), klik tombol **Buat Tindakan Korektif**.
   - Formulir rencana tindakan akan **terbuka langsung di kartu temuan tersebut** (tidak perlu pindah halaman).
   - Alternatif lain: Anda juga dapat membuatnya dari menu **Tindakan Korektif** (`/dashboard/dosen/tindakan-korektif`) pada bagian **Buat Rencana Tindakan Korektif Baru** lalu memilih temuan terbuka.
4. Isi seluruh kolom berikut:
   - **Batas Waktu Penyelesaian** (wajib; terisi awal dari tenggat temuan jika tersedia).
   - **Akar Masalah** (wajib, minimal 5 karakter) — jelaskan mengapa ketidaksesuaian terjadi.
   - **Tindakan Koreksi** (wajib, minimal 5 karakter) — langkah perbaikan langsung yang akan dilakukan.
   - **Tindakan Pencegahan** (opsional) — langkah agar masalah tidak terulang semester berikutnya.
5. Pilih salah satu tombol:
   - **Simpan Draft** — menyimpan rencana sementara (`status: draft`) dan masih dapat diubah sebelum diajukan.
   - **Ajukan ke Auditor** — mengirim rencana untuk diperiksa auditor (`status: diajukan`).

##### Tahap 2 — Auditor Meninjau Rencana
1. Login sebagai **Auditor**.
2. Buka menu **Verifikasi** (`/dashboard/auditor/verifikasi`).
3. Periksa isi rencana dosen dan isi **Catatan Review Rencana** (minimal 3 karakter).
4. Pilih keputusan:
   - **Setujui Rencana** (`status: disetujui`, status temuan menjadi `dalam_perbaikan`).
   - **Tolak** (`status: ditolak`, status temuan menjadi `menunggu_tindakan`).
5. **Jika ditolak (atau masih draft)**: Dosen membuka menu **Temuan Auditor** atau **Tindakan Korektif**, klik **Perbaiki Rencana** / **Edit Rencana**, ubah isinya sesuai catatan auditor, lalu klik **Ajukan Ulang ke Auditor**.

##### Tahap 3 — Dosen Melaksanakan Perbaikan & Mengunggah Bukti
1. Setelah rencana disetujui (`disetujui` atau `dikerjakan`), buka menu **Tindakan Korektif** (`/dashboard/dosen/tindakan-korektif`) — atau klik **Laksanakan & Unggah Bukti** pada kartu temuan di halaman **Temuan Auditor**.
2. *(Opsional)* Klik **Mulai Kerjakan** untuk menandai progres (`status: dikerjakan`).
3. Pada bagian **Bukti Perbaikan**, isi **Nama bukti perbaikan** dan tautan URL (wajib diawali `https://` atau `http://`, panjang 8–500 karakter), lalu klik **Tambah Bukti**.
4. Isi **Catatan Pelaksanaan** (wajib, minimal 5 karakter) yang menjelaskan perbaikan yang sudah dilakukan.
5. Klik **Ajukan Verifikasi** (`status: selesai`, status temuan menjadi `menunggu_verifikasi`).
   - Catatan: Sistem mewajibkan minimal **1 tautan bukti perbaikan** dan **catatan pelaksanaan ≥ 5 karakter** sebelum verifikasi dapat diajukan.

##### Tahap 4 — Auditor Melakukan Verifikasi Akhir
1. Login sebagai **Auditor** dan buka menu **Verifikasi** (`/dashboard/auditor/verifikasi`).
2. Periksa catatan pelaksanaan dan tautan **Bukti Perbaikan Terkait**.
3. Pilih **Hasil Verifikasi**, isi **Catatan Verifikasi** (minimal 5 karakter), lalu klik **Simpan Verifikasi**:
   - **Efektif (Tutup Temuan)**: temuan berubah menjadi `ditutup` dan berpindah ke **Riwayat Verifikasi Anda**.
   - **Belum Efektif (Perbaiki Ulang)**: tindakan kembali ke status `dikerjakan` (temuan `dalam_perbaikan`) agar Dosen dapat menambahkan bukti perbaikan lanjutan dan mengajukan verifikasi kembali.

#### Ringkasan Validasi Form Tindakan Korektif

- **Akar Masalah**: wajib, minimal 5 karakter, maksimal 2000 karakter.
- **Tindakan Koreksi**: wajib, minimal 5 karakter, maksimal 2000 karakter.
- **Tindakan Pencegahan**: opsional, maksimal 2000 karakter.
- **Batas Waktu Penyelesaian**: wajib diisi.
- **Tautan Bukti Perbaikan**: wajib URL valid diawali `https://` atau `http://`.
- **Catatan Pelaksanaan** (saat Ajukan Verifikasi): wajib, minimal 5 karakter + minimal 1 bukti perbaikan.

#### Contoh Pengisian

- **Temuan**: Dosen belum menyediakan RPS sesuai ketentuan.
- **Akar Masalah**: Template RPS prodi diperbarui di awal semester dan file belum diunggah ke folder kelas.
- **Tindakan Koreksi**: Menyusun ulang RPS sesuai template terbaru dan mengunggahnya ke tautan bukti pembelajaran kelas.
- **Tindakan Pencegahan**: Memeriksa kelengkapan dokumen RPS pada checklist pra-perkuliahan H-7 sebelum semester dimulai.
- **Batas Waktu**: mengikuti tenggat dari auditor (atau lebih cepat).

#### Status Tindakan Korektif

- `draft`: masih disusun dosen.
- `diajukan`: menunggu peninjauan auditor.
- `disetujui`: rencana perbaikan disetujui auditor.
- `dikerjakan`: tindakan sedang dilaksanakan (atau dikembalikan auditor karena belum efektif).
- `selesai`: pelaksanaan tindakan telah diajukan untuk verifikasi akhir auditor (atau sudah diverifikasi efektif).
- `ditolak`: pengajuan rencana ditolak auditor dan perlu diperbaiki dosen.

Status `selesai` pada tindakan tidak otomatis berarti temuan sudah ditutup; temuan hanya menjadi `ditutup` setelah auditor menyimpan hasil verifikasi **`efektif`**.

### 4.10 Verifikasi oleh Auditor

Setelah dosen mengajukan bukti perbaikan, auditor melakukan verifikasi.

Auditor memeriksa:

- Apakah tindakan sesuai dengan rencana?
- Apakah bukti perbaikan valid?
- Apakah akar masalah sudah ditangani?
- Apakah ketidaksesuaian benar-benar sudah diperbaiki?
- Apakah perbaikan efektif?

Hasil verifikasi:

- `efektif`
- `belum_efektif`

Jika efektif:

1. Auditor menyatakan tindakan efektif.
2. Sistem menyimpan hasil verifikasi.
3. Status temuan berubah menjadi `ditutup`.

Jika belum efektif:

1. Auditor menyatakan perbaikan belum efektif.
2. Auditor memberikan catatan alasan.
3. Temuan tetap terbuka untuk ditindaklanjuti.
4. Dosen melakukan perbaikan lanjutan.
5. Dosen mengajukan bukti kembali.
6. Auditor melakukan verifikasi ulang.

Verifikasi harus dilakukan auditor yang berwenang, bukan dosen yang melakukan perbaikan.

### 4.11 Evaluasi oleh Mahasiswa

Mahasiswa memberikan evaluasi terhadap kelas yang benar-benar diikutinya.

Evaluasi digunakan sebagai salah satu sumber informasi untuk menilai mutu pembelajaran.

Ketentuan:

- Mahasiswa hanya dapat mengakses kelas yang diikutinya.
- Mahasiswa hanya dapat mengirimkan evaluasi satu kali untuk setiap kelas.
- Evaluasi harus memiliki periode dan konteks kelas yang jelas.
- Hasil evaluasi dapat digunakan dalam laporan mutu pembelajaran.

Evaluasi mahasiswa merupakan sumber penilaian tersendiri dan tidak boleh otomatis menggantikan hasil audit auditor.

### 4.12 Pelaporan dan Monitoring Pimpinan

Setelah proses audit dan tindak lanjut berjalan, sistem menyediakan informasi bagi pimpinan.

Informasi dashboard:

- Jumlah periode audit.
- Jumlah kelas yang diaudit.
- Jumlah audit selesai.
- Jumlah audit berjalan.
- Jumlah temuan.
- Jumlah temuan mayor, minor, dan observasi.
- Jumlah temuan terbuka.
- Jumlah tindakan korektif dalam proses.
- Jumlah temuan yang sudah ditutup.
- Hasil verifikasi.
- Statistik hasil evaluasi mahasiswa.
- Persentase penyelesaian tindak lanjut.

Laporan dapat ditampilkan berdasarkan:

- Periode akademik.
- Periode audit.
- Program studi.
- Mata kuliah.
- Kelas.
- Dosen.
- Auditor.

Sistem juga menyediakan laporan audit per kelas dan laporan rekapitulasi periode audit dalam bentuk dokumen atau PDF.

---

## 5. Hubungan Antar Data Utama

Gambaran hubungan entitas bisnis:

```mermaid
erDiagram
    PERIODE_AKADEMIK ||--o{ KELAS : memiliki
    MATA_KULIAH ||--o{ KELAS : dibuka_sebagai
    USER ||--o{ KELAS : mengampu

    PERIODE_AKADEMIK ||--o{ PERIODE_AUDIT : menjadi_dasar
    PERIODE_AUDIT ||--o{ AUDIT : menghasilkan
    KELAS ||--o{ AUDIT : diaudit
    USER ||--o{ AUDIT : menjadi_auditor

    STANDAR_MUTU ||--o{ INSTRUMEN : memiliki
    AUDIT ||--o{ AUDIT_ITEM : memiliki_checklist
    INSTRUMEN ||--o{ AUDIT_ITEM : menjadi_acuan

    AUDIT ||--o{ BUKTI : memiliki
    AUDIT ||--o{ TEMUAN : menghasilkan
    TEMUAN ||--o{ TINDAKAN_KOREKTIF : ditindaklanjuti
    TINDAKAN_KOREKTIF ||--o{ VERIFIKASI : diverifikasi

    KELAS ||--o{ EVALUASI : dievaluasi
    USER ||--o{ EVALUASI : mengisi
```

Diagram ini menggambarkan hubungan konseptual. Implementasi FK, kardinalitas aktual, dan nama kolom harus mengikuti schema Drizzle yang tersedia dalam project.

---

## 6. Aturan Bisnis yang Wajib Dipertahankan

1. Audit selalu dilakukan terhadap kelas perkuliahan.
2. Setiap kelas hanya memiliki satu audit dalam satu periode audit.
3. Satu periode audit dapat memiliki banyak audit.
4. Setiap audit memiliki checklist berdasarkan instrumen aktif saat audit dibuat.
5. Checklist menyimpan snapshot kode, pertanyaan, dan bobot instrumen.
6. Auditor tidak boleh mengaudit kelas yang diajarnya sendiri.
7. Hanya auditor yang ditugaskan yang boleh melakukan penilaian dan verifikasi audit terkait.
8. Dosen hanya dapat mengakses data kelas yang menjadi tanggung jawabnya.
9. Mahasiswa hanya dapat mengevaluasi kelas tempat mereka terdaftar.
10. Mahasiswa hanya dapat mengirim evaluasi satu kali per kelas.
11. Dosen tidak boleh mengubah hasil penilaian auditor.
12. Dosen tidak boleh memverifikasi tindakan korektifnya sendiri.
13. Temuan tidak boleh ditutup hanya karena dosen mengunggah bukti perbaikan.
14. Temuan hanya dapat ditutup setelah auditor menyatakan perbaikan efektif.
15. Setiap perubahan status harus mengikuti alur bisnis yang sah.
16. Data historis audit harus tetap dapat ditelusuri.
17. Operasi yang saling bergantung harus menggunakan transaksi database.
18. Hak akses harus divalidasi di sisi server, bukan hanya menyembunyikan tombol di UI.
19. Setiap mutasi penting harus dicatat dalam log aktivitas.
20. Sistem harus mencegah perubahan data yang merusak riwayat audit.

---

## 7. Status dan Transisi Proses

### Periode Audit

`draft → berjalan → selesai → ditutup`

### Audit

Status yang tersedia:

- `dijadwalkan`
- `berjalan`
- `menunggu_review`
- `selesai`
- `dibatalkan`

Transisi harus disesuaikan dengan tahapan pemeriksaan dan aturan penyelesaian audit.

### Checklist Audit

- `belum_dinilai`
- `sesuai`
- `tidak_sesuai`
- `observasi`
- `tidak_berlaku`

### Temuan

- `terbuka`
- `menunggu_tindakan`
- `dalam_perbaikan`
- `menunggu_verifikasi`
- `ditutup`

### Tindakan Korektif

- `draft`
- `diajukan`
- `disetujui`
- `dikerjakan`
- `selesai`
- `ditolak`

### Verifikasi

- `efektif`
- `belum_efektif`

Status harus diubah melalui Server Action atau proses server yang tervalidasi, bukan melalui manipulasi langsung dari client.

---

## 8. Teknologi dan Arsitektur Implementasi

Stack aplikasi:

- Next.js App Router.
- TypeScript.
- React.
- Tailwind CSS.
- React Aria Components.
- Drizzle ORM.
- Neon PostgreSQL.
- Better Auth.
- Zod.
- React Hook Form.
- TanStack Table.
- Recharts.
- @react-pdf/renderer.

Pola implementasi:

1. Halaman yang membutuhkan data awal menggunakan Server Component.
2. Interaksi pengguna menggunakan Client Component seperlunya.
3. Mutasi data menggunakan Server Actions.
4. Setiap input divalidasi dengan Zod di sisi server.
5. Query database menggunakan Drizzle ORM.
6. Otorisasi dilakukan pada server berdasarkan sesi dan role.
7. Setiap mutasi penting dicatat dalam log aktivitas.
8. Gunakan transaksi untuk proses yang membutuhkan konsistensi beberapa tabel.
9. Gunakan `revalidatePath` setelah perubahan data yang relevan.
10. File bukti harus menggunakan mekanisme penyimpanan file yang sesuai dan tidak menyimpan file biner langsung ke tabel database tanpa kebutuhan khusus.

### Catatan khusus Neon

Jika menggunakan driver `neon-http`, jangan menggunakan transaksi interaktif `db.transaction(async (tx) => ...)` karena driver HTTP tidak mendukung transaksi interaktif tersebut.

Gunakan driver Neon yang mendukung transaksi, seperti `drizzle-orm/neon-serverless` dengan `Pool`, jika proses membutuhkan transaksi interaktif.

---

## 9. Prinsip UI/UX

Antarmuka harus berorientasi pada kebutuhan masing-masing role.

Prinsip desain:

- Profesional dan minimalis.
- Navigasi jelas berdasarkan role.
- Informasi audit mudah dipahami.
- Status proses terlihat jelas.
- Form tidak terlalu padat.
- Tabel memiliki pencarian dan filter jika diperlukan.
- Tampilan responsif.
- Tidak menggunakan dekorasi berlebihan.
- Gunakan istilah Bahasa Indonesia yang konsisten.

Prioritaskan kejelasan informasi dibandingkan dekorasi visual.

---

## 10. Panduan untuk AI atau Developer Berikutnya

Sebelum mengubah atau menambahkan fitur:

1. Pelajari schema Drizzle yang sudah tersedia.
2. Periksa relasi antar tabel sebelum membuat query.
3. Periksa Server Action yang sudah ada.
4. Ikuti pola autentikasi dan otorisasi project.
5. Gunakan komponen UI yang sudah tersedia.
6. Jangan mengganti React Aria Components dengan Radix tanpa alasan teknis yang kuat.
7. Jangan membuat tabel atau enum baru sebelum memastikan belum tersedia.
8. Jangan mengasumsikan nama kolom berdasarkan nama properti TypeScript.
9. Pastikan perubahan schema sesuai dengan kondisi database Neon.
10. Pertahankan riwayat audit dan integritas data.
11. Jangan membuat alur bisnis baru yang bertentangan dengan siklus audit.
12. Jangan mengarang fitur atau aturan yang belum disepakati.

Jika ada bagian schema atau alur yang belum jelas, tanyakan atau periksa implementasi yang sudah ada terlebih dahulu.

### Fokus utama aplikasi

Aplikasi ini harus mampu menjawab lima pertanyaan:

1. Apakah pembelajaran pada suatu kelas sudah sesuai standar mutu?
2. Apa saja ketidaksesuaian yang ditemukan auditor?
3. Apa tindakan perbaikan yang dilakukan dosen?
4. Apakah tindakan perbaikan tersebut benar-benar efektif?
5. Bagaimana kondisi mutu pembelajaran secara keseluruhan berdasarkan hasil audit dan evaluasi?

**Kesimpulan:**

Sistem Informasi Audit Mutu Pembelajaran Perkuliahan adalah sistem pengendalian dan evaluasi mutu akademik yang menghubungkan standar mutu, instrumen audit, dosen, auditor, mahasiswa, temuan, tindakan korektif, verifikasi, dan pelaporan dalam satu siklus pengawasan mutu pembelajaran yang terdokumentasi dan dapat dipertanggungjawabkan.
