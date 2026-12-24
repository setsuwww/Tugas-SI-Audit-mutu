"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Edit2,
  Eye,
  EyeOff,
  Loader,
  Search,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  appendLog,
  createUserByAdmin,
  listProdi,
  listUsers,
  updateUserByAdmin,
} from "@/lib/firestore-service";
import {
  ROLE_LABELS,
  type ProdiDoc,
  type UserRecord,
  type UserRole,
} from "@/lib/sipmi-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ROLES: UserRole[] = ["admin", "auditor", "dosen", "mahasiswa", "pimpinan"];

const INITIAL_CREATE_FORM = {
  name: "",
  email: "",
  password: "",
  role: "dosen" as UserRole,
  aktif: true,
  prodiId: "",
  nidnNim: "",
  telepon: "",
  angkatan: "",
  sendVerification: true,
};

function parseAngkatan(raw: string): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 1990 || num > 2100) {
    return { error: "Angkatan harus berupa tahun antara 1990 dan 2100." };
  }
  return { value: num };
}

export default function AdminPenggunaPage() {
  const { authReady, user, profile } = useFirebase();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [prodiList, setProdiList] = useState<ProdiDoc[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_CREATE_FORM);

  const [editing, setEditing] = useState<UserRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    role: "mahasiswa" as UserRole,
    aktif: true,
    prodiId: "",
    nidnNim: "",
    telepon: "",
    angkatan: "",
  });

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const [u, p] = await Promise.all([listUsers(true), listProdi()]);
      setUsers(u);
      setProdiList(p);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memuat pengguna.");
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    const t = setTimeout(() => { void loadData(); }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  function openCreate() {
    setCreateForm(INITIAL_CREATE_FORM);
    setShowPassword(false);
    setCreateOpen(true);
  }

  function openEdit(item: UserRecord) {
    setEditing(item);
    setForm({
      name: item.name,
      role: item.role,
      aktif: item.aktif,
      prodiId: item.prodiId || "",
      nidnNim: item.nidnNim || "",
      telepon: item.telepon || "",
      angkatan: item.angkatan ? String(item.angkatan) : "",
    });
  }

  async function handleCreate() {
    if (!user) return;
    if (createForm.name.trim().length < 2) {
      toast.error("Nama minimal 2 karakter.");
      return;
    }
    if (!createForm.email.trim()) {
      toast.error("Email wajib diisi.");
      return;
    }
    if (createForm.password.length < 6) {
      toast.error("Kata sandi minimal 6 karakter.");
      return;
    }
    const angkatanParsed = parseAngkatan(createForm.angkatan);
    if (angkatanParsed.error) {
      toast.error(angkatanParsed.error);
      return;
    }

    setCreating(true);
    try {
      const prodi = prodiList.find((p) => p.id === createForm.prodiId);
      const result = await createUserByAdmin({
        name: createForm.name,
        email: createForm.email,
        password: createForm.password,
        role: createForm.role,
        aktif: createForm.aktif,
        prodiId: prodi?.id,
        prodiNama: prodi?.nama,
        nidnNim: createForm.nidnNim || undefined,
        telepon: createForm.telepon || undefined,
        angkatan:
          createForm.role === "mahasiswa" ? angkatanParsed.value : undefined,
        sendVerification: createForm.sendVerification,
      });
      try {
        await appendLog({
          actorId: user.uid,
          actorNama: profile?.name,
          aksi: "user.create",
          entitas: "users",
          entitasId: result.uid,
          detail: `Membuat akun baru ${createForm.name.trim()} (${result.email}) dengan peran ${createForm.role}.`,
        });
      } catch {
        // Non-fatal: user account & profile were already created.
      }

      if (createForm.sendVerification && !result.verificationSent) {
        toast.success(
          "Pengguna baru dibuat, tetapi email verifikasi gagal dikirim otomatis. Pengguna dapat meminta kirim ulang saat login.",
        );
      } else if (result.verificationSent) {
        toast.success(
          "Pengguna baru berhasil dibuat dan email verifikasi telah dikirim.",
        );
      } else {
        toast.success("Pengguna baru berhasil dibuat.");
      }

      setCreateOpen(false);
      setCreateForm(INITIAL_CREATE_FORM);
      await loadData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membuat pengguna baru.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleSave() {
    if (!editing || !user) return;
    if (form.name.trim().length < 2) {
      toast.error("Nama minimal 2 karakter.");
      return;
    }
    const angkatanParsed = parseAngkatan(form.angkatan);
    if (angkatanParsed.error) {
      toast.error(angkatanParsed.error);
      return;
    }

    setSaving(true);
    try {
      const prodi = prodiList.find((p) => p.id === form.prodiId);
      await updateUserByAdmin(editing.uid, {
        name: form.name,
        role: form.role,
        aktif: form.aktif,
        prodiId: prodi?.id,
        prodiNama: prodi?.nama,
        nidnNim: form.nidnNim,
        telepon: form.telepon,
        email: editing.email,
        angkatan: angkatanParsed.value,
      });
      await appendLog({
        actorId: user.uid,
        actorNama: profile?.name,
        aksi: "user.update",
        entitas: "users",
        entitasId: editing.uid,
        detail: `Memperbarui peran ${editing.name} menjadi ${form.role} (${form.aktif ? "aktif" : "nonaktif"}).`,
      });
      toast.success("Profil pengguna berhasil diperbarui.");
      setEditing(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.nidnNim || "").toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">Admin / Pengguna</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Manajemen Pengguna
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Buat akun pengguna baru, atur peran, dan kelola status aktif
            pengguna di Firebase Authentication &amp; Firestore.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-sm border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            <ShieldCheck size={15} />
            <span>{users.length} akun terdaftar</span>
          </div>
          <Button size="sm" onPress={openCreate} className="gap-1.5">
            <UserPlus size={15} />
            <span>Tambah Pengguna</span>
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, NIDN/NIM, peran..."
            className="pl-9"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3">NIDN / NIM</th>
              <th className="px-4 py-3">Prodi</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  <span className="inline-flex items-center gap-2">
                    <Loader className="size-4 animate-spin text-slate-600" />
                    Memuat data pengguna dari Firestore...
                  </span>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Tidak ada pengguna ditemukan.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.uid} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {item.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.email || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-sm border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {ROLE_LABELS[item.role]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.nidnNim || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.prodiNama || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-xs font-medium ${
                        item.aktif
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-red-200 bg-red-50 text-red-700"
                      }`}
                    >
                      {item.aktif ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() => openEdit(item)}
                      className="gap-1.5"
                    >
                      <Edit2 size={14} />
                      <span>Atur</span>
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Dialog Tambah Pengguna Baru */}
      <Dialog
        isOpen={createOpen}
        isDismissable={!creating}
        showCloseButton={!creating}
        onOpenChange={(open) => {
          if (!open && !creating) setCreateOpen(false);
        }}
      >
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Tambah Pengguna Baru
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Akun dibuat langsung di Firebase Authentication tanpa keluar dari
              sesi admin Anda.
            </p>
          </div>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nama Lengkap</Label>
              <Input
                value={createForm.name}
                onChange={(e) =>
                  setCreateForm({ ...createForm, name: e.target.value })
                }
                placeholder="Contoh: Dr. Budi Santoso"
                disabled={creating}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                value={createForm.email}
                onChange={(e) =>
                  setCreateForm({ ...createForm, email: e.target.value })
                }
                placeholder="nama@kampus.ac.id"
                autoComplete="off"
                disabled={creating}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Kata Sandi Awal</Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={createForm.password}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, password: e.target.value })
                  }
                  placeholder="Minimal 6 karakter"
                  autoComplete="new-password"
                  className="pr-10"
                  disabled={creating}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Lihat kata sandi"
                  }
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Peran</Label>
                <Select
                  aria-label="Peran pengguna baru"
                  className="w-full"
                  selectedKey={createForm.role}
                  isDisabled={creating}
                  onSelectionChange={(key) => {
                    if (key == null) return;
                    setCreateForm({
                      ...createForm,
                      role: String(key) as UserRole,
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} id={r}>
                        {ROLE_LABELS[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Program Studi</Label>
                <Select
                  aria-label="Program Studi pengguna baru"
                  className="w-full"
                  selectedKey={createForm.prodiId || "__none__"}
                  isDisabled={creating}
                  onSelectionChange={(key) =>
                    setCreateForm({
                      ...createForm,
                      prodiId:
                        key == null || String(key) === "__none__"
                          ? ""
                          : String(key),
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem id="__none__">— Tanpa Prodi —</SelectItem>
                    {prodiList.map((p) => (
                      <SelectItem key={p.id} id={p.id}>
                        {p.kode} — {p.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>NIDN / NIM (opsional)</Label>
                <Input
                  value={createForm.nidnNim}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, nidnNim: e.target.value })
                  }
                  placeholder="Contoh: 0412088901"
                  disabled={creating}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Telepon (opsional)</Label>
                <Input
                  value={createForm.telepon}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, telepon: e.target.value })
                  }
                  placeholder="0812xxxxxxxx"
                  disabled={creating}
                />
              </div>
            </div>
            {createForm.role === "mahasiswa" && (
              <div className="space-y-1.5">
                <Label>Angkatan (opsional)</Label>
                <Input
                  type="number"
                  min={1990}
                  max={2100}
                  value={createForm.angkatan}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, angkatan: e.target.value })
                  }
                  placeholder="Contoh: 2026"
                  disabled={creating}
                />
              </div>
            )}
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={createForm.aktif}
                disabled={creating}
                onChange={(e) =>
                  setCreateForm({ ...createForm, aktif: e.target.checked })
                }
              />
              Akun aktif (dapat login dan mengakses SIPMI)
            </label>
            <label className="flex items-start gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={createForm.sendVerification}
                disabled={creating}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    sendVerification: e.target.checked,
                  })
                }
              />
              <span>
                Kirim email verifikasi otomatis (pengguna wajib verifikasi email
                sebelum dapat masuk ke dashboard SIPMI).
              </span>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              isDisabled={creating}
              onPress={() => setCreateOpen(false)}
            >
              Batal
            </Button>
            <Button
              isDisabled={creating}
              onPress={() => void handleCreate()}
              className="gap-1.5"
            >
              {creating ? (
                <Loader className="size-3.5 animate-spin" />
              ) : (
                <UserPlus size={14} />
              )}
              <span>{creating ? "Membuat akun..." : "Buat Pengguna"}</span>
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Dialog Atur Pengguna */}
      <Dialog
        isOpen={Boolean(editing)}
        isDismissable={!saving}
        showCloseButton={!saving}
        onOpenChange={(open) => {
          if (!open && !saving) setEditing(null);
        }}
      >
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Atur Pengguna
          </h2>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nama</Label>
              <Input
                value={form.name}
                disabled={saving}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Peran</Label>
              <Select
                aria-label="Peran pengguna"
                className="w-full"
                selectedKey={form.role}
                isDisabled={saving}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, role: String(key) as UserRole });
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} id={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Program Studi</Label>
              <Select
                aria-label="Program Studi"
                className="w-full"
                selectedKey={form.prodiId || "__none__"}
                isDisabled={saving}
                onSelectionChange={(key) =>
                  setForm({
                    ...form,
                    prodiId:
                      key == null || String(key) === "__none__"
                        ? ""
                        : String(key),
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem id="__none__">— Tanpa Program Studi —</SelectItem>
                  {prodiList.map((p) => (
                    <SelectItem key={p.id} id={p.id}>
                      {p.kode} — {p.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>NIDN / NIM</Label>
                <Input
                  value={form.nidnNim}
                  disabled={saving}
                  onChange={(e) => setForm({ ...form, nidnNim: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Telepon</Label>
                <Input
                  value={form.telepon}
                  disabled={saving}
                  onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                />
              </div>
            </div>
            {form.role === "mahasiswa" && (
              <div className="space-y-1.5">
                <Label>Angkatan</Label>
                <Input
                  type="number"
                  min={1990}
                  max={2100}
                  value={form.angkatan}
                  disabled={saving}
                  onChange={(e) =>
                    setForm({ ...form, angkatan: e.target.value })
                  }
                />
              </div>
            )}
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.aktif}
                disabled={saving}
                onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
              />
              Akun aktif (dapat login dan mengakses SIPMI)
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              isDisabled={saving}
              onPress={() => setEditing(null)}
            >
              Batal
            </Button>
            <Button
              isDisabled={saving}
              onPress={() => void handleSave()}
              className="gap-1.5"
            >
              {saving && <Loader className="size-3.5 animate-spin" />}
              <span>{saving ? "Menyimpan..." : "Simpan"}</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
