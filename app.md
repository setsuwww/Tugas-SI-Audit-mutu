# app.md — Sistem Informasi Audit Mutu Pembelajaran

Dokumen konteks proyek. Baca ini sebelum menulis kode.

## 1. Tujuan

Aplikasi untuk menjalankan **audit mutu internal pembelajaran** di perguruan tinggi.
Yang diaudit adalah **kelas** (mata kuliah yang dibuka pada satu periode akademik, diampu satu dosen),
bukan mata kuliah mentah.

Alur utama:

1. Admin membuat **periode audit** dan menghasilkan audit untuk semua kelas.
2. **Dosen** mengunggah bukti (RPS, absensi, nilai, materi).
3. **Auditor** mengisi checklist (`audit_item`) dan mencatat **temuan**.
4. Dosen mengisi **tindakan korektif** (akar masalah, rencana, batas waktu).
5. Auditor melakukan **verifikasi** efektif / belum efektif, lalu temuan ditutup.
6. **Mahasiswa** mengisi kuesioner evaluasi pembelajaran untuk kelas yang diikuti.
7. **Pimpinan** melihat dashboard dan laporan.

## 2. Peran

| Peran | Hak akses |
|---|---|
| `admin` | Kelola semua master data, periode, instrumen, user |
| `auditor` | Mengisi audit, temuan, verifikasi. Tidak boleh mengaudit kelas yang ia ajar |
| `dosen` | Unggah bukti, lihat temuan kelasnya, isi tindakan korektif |
| `mahasiswa` | Isi evaluasi hanya untuk kelas yang terdaftar, satu kali per kelas |
| `pimpinan` | Hanya baca: dashboard dan laporan |

Pengecekan peran dilakukan **di server** (Server Action, layout, route handler), bukan hanya dengan menyembunyikan tombol.
Aturan independensi auditor dicek di `src/lib/permissions.ts`.

## 3. Stack

- Next.js (App Router) + TypeScript
- Neon (PostgreSQL) + Drizzle ORM. Skema: `src/db/schema.ts`
- Better Auth (kolom tambahan `role`, `nidnNim`, `prodiId` didaftarkan sebagai `additionalFields`)
- Tailwind CSS
- **React Aria Components** lewat komponen shadcn yang sudah terpasang di `src/components/ui/`
- Zod + React Hook Form
- TanStack Table, Recharts, @react-pdf/renderer

## 4. Aturan UI: React Aria, BUKAN Radix

Komponen di `src/components/ui/` memakai API **React Aria**. Jangan menulis kode dengan API Radix.
Sebelum memakai komponen, **buka file komponennya** dan ikuti props yang ada di sana.

| Konsep | Radix (JANGAN) | React Aria (PAKAI) |
|---|---|---|
| Nilai terpilih di Select | `value` | `selectedKey` |
| Event perubahan Select | `onValueChange` / `onChange` | `onSelectionChange` |
| Item pilihan | `<SelectItem value="x">` | `<SelectItem id="x">` |
| Tampilan nilai terpilih | `<SelectValue placeholder="..." />` | `<SelectValue>` dengan `children` (cek file komponen) |
| Nonaktif | `disabled` | `isDisabled` |
| Checkbox / Switch | `checked`, `onCheckedChange` | `isSelected`, `onChange` |
| Input teks | `onChange={(e) => e.target.value}` | `onChange={(value) => value}` (menerima nilai, bukan event) |
| Dialog | `open`, `onOpenChange` | `isOpen`, `onOpenChange` |

Contoh Select dengan React Hook Form:

```tsx
<Controller
  control={control}
  name="role"
  render={({ field }) => (
    <Select
      selectedKey={field.value}
      onSelectionChange={(key) => field.onChange(key === null ? "" : String(key))}
    >
      <SelectTrigger>
        <SelectValue>{(v) => v.selectedText ?? "Pilih peran"}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem id="admin">Admin</SelectItem>
        <SelectItem id="auditor">Auditor</SelectItem>
      </SelectContent>
    </Select>
  )}
/>
```

Catatan: bentuk `SelectValue` di atas hanya contoh. Ikuti implementasi sebenarnya di `src/components/ui/select.tsx`.
Key dari React Aria bertipe `string | number | null`, jadi selalu konversi sebelum disimpan.

## 5. Konvensi kode

- Mutasi data lewat **Server Actions** di `src/actions/`, divalidasi dengan Zod.
- Akses data lewat Drizzle (`db.query.*` dengan `with`) di server component.
- Setiap mutasi menulis ke `log_aktivitas`.
- Kolom otomatis, jangan diisi dari form: `audit.skor`, `temuan.kode`, `temuan.tenggat`.
- Pesan UI dan label dalam **Bahasa Indonesia**. Nama tabel dan kolom juga Indonesia.
- Jangan memakai `localStorage` untuk data bisnis. Semua data di database.

## 6. Struktur folder

```
src/
  app/
    (auth)/login/
    (dashboard)/
      mata-kuliah/  kelas/  audit/  temuan/  tindakan-korektif/
      evaluasi/  laporan/  pengaturan/
  actions/          # Server Actions
  components/ui/    # komponen shadcn berbasis React Aria
  db/               # schema.ts, index.ts, seed.ts
  lib/              # auth.ts, permissions.ts, skor.ts, notifikasi.ts
```

## 7. Fitur otomatis

- Generate audit massal: satu klik membuat audit untuk semua kelas di periode, lengkap dengan item dari instrumen aktif.
- Skor audit dihitung dari bobot item.
- Status temuan mengikuti status tindakan dan verifikasi.
- Notifikasi: penugasan, tenggat mendekati atau terlewat, tindakan diajukan, verifikasi selesai.
- Laporan PDF per kelas dan per periode.

## 8. Perintah

```bash
npm run dev
npx drizzle-kit push      # sinkronkan skema ke Neon
npx tsx src/db/seed.ts    # data demo
```