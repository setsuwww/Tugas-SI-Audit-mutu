"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  deleteMataKuliah,
  listMataKuliah,
  listProdi,
  saveMataKuliah,
} from "@/lib/firestore-service";
import type { MataKuliahDoc, ProdiDoc } from "@/lib/sipmi-types";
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

export default function AdminMataKuliahPage() {
  const { authReady, user } = useFirebase();
  const [items, setItems] = useState<MataKuliahDoc[]>([]);
  const [prodiList, setProdiList] = useState<ProdiDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kode: "",
    nama: "",
    sks: "3",
    semesterPaket: "1",
    prodiId: "",
    aktif: true,
  });

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const [mk, p] = await Promise.all([listMataKuliah(), listProdi()]);
      setItems(mk);
      setProdiList(p);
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
    setForm({
      kode: "",
      nama: "",
      sks: "3",
      semesterPaket: "1",
      prodiId: prodiList[0]?.id || "",
      aktif: true,
    });
    setOpen(true);
  }

  function openEdit(item: MataKuliahDoc) {
    setEditingId(item.id);
    setForm({
      kode: item.kode,
      nama: item.nama,
      sks: String(item.sks),
      semesterPaket: item.semesterPaket ? String(item.semesterPaket) : "",
      prodiId: item.prodiId,
      aktif: item.aktif,
    });
    setOpen(true);
  }

  async function handleSave() {
    if (!form.kode.trim() || !form.nama.trim() || !form.prodiId) {
      toast.error("Kode, nama, dan program studi wajib diisi.");
      return;
    }
    const prodi = prodiList.find((p) => p.id === form.prodiId);
    setSaving(true);
    try {
      await saveMataKuliah({
        id: editingId,
        kode: form.kode,
        nama: form.nama,
        sks: Number(form.sks) || 2,
        semesterPaket: form.semesterPaket ? Number(form.semesterPaket) : undefined,
        prodiId: form.prodiId,
        prodiNama: prodi?.nama,
        aktif: form.aktif,
      });
      toast.success("Mata kuliah disimpan.");
      setOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">Admin / Mata Kuliah</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Mata Kuliah
          </h1>
        </div>
        <Button onPress={openCreate} className="gap-1.5" isDisabled={prodiList.length === 0}>
          <Plus size={16} />
          <span>Tambah Mata Kuliah</span>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Mata Kuliah</th>
              <th className="px-4 py-3">SKS</th>
              <th className="px-4 py-3">Prodi</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Memuat mata kuliah...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Belum ada mata kuliah.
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
                  <td className="px-4 py-3 text-slate-600">{item.sks}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.prodiNama || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-xs font-medium ${
                        item.aktif
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {item.aktif ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onPress={() => openEdit(item)}>
                        <Edit2 size={14} />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onPress={async () => {
                          await deleteMataKuliah(item.id);
                          toast.success("Mata kuliah dihapus.");
                          await loadData();
                        }}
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
            {editingId ? "Edit Mata Kuliah" : "Tambah Mata Kuliah"}
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Kode</Label>
                <Input
                  value={form.kode}
                  onChange={(e) => setForm({ ...form, kode: e.target.value })}
                  placeholder="EPID-101"
                />
              </div>
              <div className="space-y-1.5">
                <Label>SKS</Label>
                <Input
                  type="number"
                  min={1}
                  max={12}
                  value={form.sks}
                  onChange={(e) => setForm({ ...form, sks: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Nama Mata Kuliah</Label>
              <Input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Dasar Epidemiologi"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Program Studi</Label>
              <Select
                aria-label="Program Studi"
                placeholder="Pilih program studi"
                className="w-full"
                selectedKey={form.prodiId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, prodiId: String(key) });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {prodiList.map((p) => (
                    <SelectItem key={p.id} id={p.id}>
                      {p.kode} — {p.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.aktif}
                onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
              />
              Aktif
            </label>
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
