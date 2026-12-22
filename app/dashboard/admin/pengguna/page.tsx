"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, Search, ShieldCheck } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  appendLog,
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

export default function AdminPenggunaPage() {
  const { authReady, user, profile } = useFirebase();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [prodiList, setProdiList] = useState<ProdiDoc[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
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

  async function handleSave() {
    if (!editing || !user) return;
    if (form.name.trim().length < 2) {
      toast.error("Nama minimal 2 karakter.");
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
        angkatan: form.angkatan ? Number(form.angkatan) : undefined,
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
            Atur peran dan status aktif pengguna yang sudah terdaftar melalui
            Firebase Authentication.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-sm border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          <ShieldCheck size={15} />
          <span>{users.length} akun terdaftar</span>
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
                  Memuat data pengguna dari Firestore...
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

      <Dialog
        isOpen={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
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
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Peran</Label>
              <Select
                aria-label="Peran pengguna"
                className="w-full"
                selectedKey={form.role}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, role: String(key) as UserRole });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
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
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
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
                  onChange={(e) => setForm({ ...form, nidnNim: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Telepon</Label>
                <Input
                  value={form.telepon}
                  onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.aktif}
                onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
              />
              Akun aktif (dapat login dan mengakses SIPMI)
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onPress={() => setEditing(null)}>
              Batal
            </Button>
            <Button isDisabled={saving} onPress={() => void handleSave()}>
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
