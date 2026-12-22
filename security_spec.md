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
