Peran dan relasi utama
Peran: admin, auditor, dosen, mahasiswa, dan pimpinan (hanya melihat dashboard dan laporan). Semua peran ada di tabel user dengan kolom role, jadi "user (login)" sudah tercakup.
Objek yang diaudit adalah kelas, yaitu mata kuliah yang dibuka pada satu periode dan diampu satu dosen. Ini lebih tepat daripada mengaudit mata kuliah mentah, karena dosen dan semester berubah-ubah.
Alur temuan: audit → audit_item → temuan → tindakan_korektif → verifikasi.
Mahasiswa terhubung ke kelas lewat pendaftaran_kelas, dan hanya mahasiswa yang terdaftar yang boleh mengisi evaluasi. Satu mahasiswa hanya bisa mengisi satu kali per kelas.
Hal yang perlu diketahui
Aturan independensi (auditor tidak boleh mengaudit kelasnya sendiri) menyangkut dua tabel, jadi tidak bisa dijadikan constraint database. Aturan ini dicek di lib/permissions.ts saat membuat atau mengubah audit.
Better Auth: nama tabel auth sengaja singular (user, session, dan seterusnya) agar cocok dengan adapter Drizzle-nya. Kolom role, nidnNim, dan lainnya perlu didaftarkan sebagai additionalFields di konfigurasi Better Auth.
Versi Drizzle: saya memakai API relations klasik dan sintaks constraint berbentuk array (Drizzle terbaru). Kalau drizzle-kit protes, cek dokumentasi versi yang terpasang. Saya belum menjalankan skema ini terhadap database, jadi cek lewat npx drizzle-kit push.
Kolom otomatis: skor audit (dari bobot item), kode temuan, dan tenggat temuan (dari batas_tindakan_korektif_hari) tidak diisi manual. Nilainya dihitung di Server Action.
Rencana fitur (otomatis dan kompleks)
Generate audit massal: satu klik membuat audit untuk semua kelas di periode, lengkap dengan item checklist dari instrumen aktif.
Skor audit dihitung otomatis dari bobot, dan status temuan berubah mengikuti status tindakan dan verifikasi.
Notifikasi otomatis saat penugasan, tenggat mendekati atau terlewat, dan tindakan diajukan atau diverifikasi.
Dashboard per peran, grafik temuan per kategori dan prodi, serta laporan PDF per kelas dan periode.
Log aktivitas untuk semua perubahan data.
