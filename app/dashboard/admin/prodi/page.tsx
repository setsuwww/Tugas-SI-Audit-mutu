"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { deleteProdi, listProdi, saveProdi } from "@/lib/firestore-service";
import type { ProdiDoc } from "@/lib/sipmi-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";

export default function AdminProdiPage() {
  const { authReady, user } = useFirebase();
  const [items, setItems] = useState<ProdiDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kode: "",
    nama: "",
    fakultas: "",
    jenjang: "S1",
  });

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      setItems(await listProdi());
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    const t = setTimeout(() => { void loadData(); }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  function openCreate() {
    setEditingId(undefined);
    setForm({ kode: "", nama: "", fakultas: "", jenjang: "S1" });
    setOpen(true);
  }

  function openEdit(item: ProdiDoc) {
    setEditingId(item.id);
    setForm({
      kode: item.kode,
      nama: item.nama,
      fakultas: item.fakultas || "",
      jenjang: item.jenjang || "S1",
    });
    setOpen(true);
  }

  async function handleSave() {
    if (form.kode.trim().length < 2 || form.nama.trim().length < 2) {
      toast.error("Kode dan nama program studi wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      await saveProdi({ id: editingId, ...form });
      toast.success("Program studi berhasil disimpan.");
      setOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteProdi(id);
      toast.success("Program studi dihapus.");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">Admin / Program Studi</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Program Studi
          </h1>
        </div>
        <Button onPress={openCreate} className="gap-1.5">
          <Plus size={16} />
          <span>Tambah Prodi</span>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Nama Program Studi</th>
              <th className="px-4 py-3">Fakultas</th>
              <th className="px-4 py-3">Jenjang</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Memuat data program studi...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Belum ada data program studi.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                    {item.kode}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {item.nama}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.fakultas || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.jenjang || "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onPress={() => openEdit(item)}>
                        <Edit2 size={14} />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onPress={() => void handleDelete(item.id)}
                      >
                        <Trash2 size={14} className="text-red-600" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog isOpen={open} onOpenChange={setOpen}>
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? "Edit Program Studi" : "Tambah Program Studi"}
          </h2>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Kode</Label>
              <Input
                value={form.kode}
                onChange={(e) => setForm({ ...form, kode: e.target.value })}
                placeholder="KESMAS"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Nama Program Studi</Label>
              <Input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Kesehatan Masyarakat"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Fakultas</Label>
                <Input
                  value={form.fakultas}
                  onChange={(e) => setForm({ ...form, fakultas: e.target.value })}
                  placeholder="Fakultas Ilmu Kesehatan"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jenjang</Label>
                <Input
                  value={form.jenjang}
                  onChange={(e) => setForm({ ...form, jenjang: e.target.value })}
                  placeholder="S1"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onPress={() => setOpen(false)}>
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
