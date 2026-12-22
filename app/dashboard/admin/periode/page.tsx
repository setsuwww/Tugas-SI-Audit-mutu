"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  deletePeriodeAkademik,
  listPeriodeAkademik,
  savePeriodeAkademik,
} from "@/lib/firestore-service";
import type { PeriodeAkademikDoc } from "@/lib/sipmi-types";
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

export default function AdminPeriodePage() {
  const { authReady, user } = useFirebase();
  const [items, setItems] = useState<PeriodeAkademikDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    tahun: "2026/2027",
    semester: "ganjil" as "ganjil" | "genap",
    aktif: true,
    tanggalMulai: "",
    tanggalSelesai: "",
  });

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      setItems(await listPeriodeAkademik());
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
      tahun: "2026/2027",
      semester: "ganjil",
      aktif: true,
      tanggalMulai: "",
      tanggalSelesai: "",
    });
    setOpen(true);
  }

  function openEdit(item: PeriodeAkademikDoc) {
    setEditingId(item.id);
    setForm({
      tahun: item.tahun,
      semester: item.semester,
      aktif: item.aktif,
      tanggalMulai: item.tanggalMulai || "",
      tanggalSelesai: item.tanggalSelesai || "",
    });
    setOpen(true);
  }

  async function handleSave() {
    if (form.tahun.trim().length < 4) {
      toast.error("Tahun akademik wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      await savePeriodeAkademik({ id: editingId, ...form });
      toast.success("Periode akademik disimpan.");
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
          <p className="text-sm font-medium text-slate-500">Admin / Periode Akademik</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Periode Akademik
          </h1>
        </div>
        <Button onPress={openCreate} className="gap-1.5">
          <Plus size={16} />
          <span>Tambah Periode</span>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Tahun Akademik</th>
              <th className="px-4 py-3">Semester</th>
              <th className="px-4 py-3">Mulai</th>
              <th className="px-4 py-3">Selesai</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Memuat periode akademik...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Belum ada periode akademik.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {item.tahun}
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-600">
                    {item.semester}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.tanggalMulai || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.tanggalSelesai || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-xs font-medium ${
                        item.aktif
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      {item.aktif ? "Aktif" : "Arsip"}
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
                          await deletePeriodeAkademik(item.id);
                          toast.success("Periode dihapus.");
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
            {editingId ? "Edit Periode Akademik" : "Tambah Periode Akademik"}
          </h2>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Tahun Akademik</Label>
              <Input
                value={form.tahun}
                onChange={(e) => setForm({ ...form, tahun: e.target.value })}
                placeholder="2026/2027"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Semester</Label>
              <Select
                aria-label="Semester"
                className="w-full"
                selectedKey={form.semester}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({
                    ...form,
                    semester: String(key) as "ganjil" | "genap",
                  });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem id="ganjil">Ganjil</SelectItem>
                  <SelectItem id="genap">Genap</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tanggal Mulai</Label>
                <Input
                  type="date"
                  value={form.tanggalMulai}
                  onChange={(e) =>
                    setForm({ ...form, tanggalMulai: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Tanggal Selesai</Label>
                <Input
                  type="date"
                  value={form.tanggalSelesai}
                  onChange={(e) =>
                    setForm({ ...form, tanggalSelesai: e.target.value })
                  }
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.aktif}
                onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
              />
              Periode aktif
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
