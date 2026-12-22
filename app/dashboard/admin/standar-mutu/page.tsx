"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  deleteStandarMutu,
  listStandarMutu,
  saveStandarMutu,
} from "@/lib/firestore-service";
import type { StandarMutuDoc } from "@/lib/sipmi-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog } from "@/components/ui/dialog";

export default function AdminStandarMutuPage() {
  const { authReady, user } = useFirebase();
  const [items, setItems] = useState<StandarMutuDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kode: "",
    nama: "",
    acuan: "SN-Dikti",
    deskripsi: "",
    aktif: true,
  });

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      setItems(await listStandarMutu());
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    const t = setTimeout(() => { void loadData(); }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  async function handleSave() {
    if (!form.kode.trim() || !form.nama.trim()) {
      toast.error("Kode dan nama standar mutu wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      await saveStandarMutu({ id: editingId, ...form });
      toast.success("Standar mutu disimpan.");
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
          <p className="text-sm font-medium text-slate-500">Admin / Standar Mutu</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Standar Mutu
          </h1>
        </div>
        <Button
          onPress={() => {
            setEditingId(undefined);
            setForm({ kode: "", nama: "", acuan: "SN-Dikti", deskripsi: "", aktif: true });
            setOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus size={16} />
          <span>Tambah Standar</span>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Nama Standar</th>
              <th className="px-4 py-3">Acuan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Memuat standar mutu...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Belum ada standar mutu.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                    {item.kode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{item.nama}</p>
                    {item.deskripsi && (
                      <p className="text-xs text-slate-500">{item.deskripsi}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.acuan || "—"}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                      {item.aktif ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onPress={() => {
                          setEditingId(item.id);
                          setForm({
                            kode: item.kode,
                            nama: item.nama,
                            acuan: item.acuan || "",
                            deskripsi: item.deskripsi || "",
                            aktif: item.aktif,
                          });
                          setOpen(true);
                        }}
                      >
                        <Edit2 size={14} />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onPress={async () => {
                          try {
                            await deleteStandarMutu(item.id);
                            toast.success("Standar dihapus.");
                            await loadData();
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Gagal menghapus standar mutu.",
                            );
                          }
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
            {editingId ? "Edit Standar Mutu" : "Tambah Standar Mutu"}
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Kode</Label>
                <Input
                  value={form.kode}
                  onChange={(e) => setForm({ ...form, kode: e.target.value })}
                  placeholder="SPMI-PEMB-01"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Acuan</Label>
                <Input
                  value={form.acuan}
                  onChange={(e) => setForm({ ...form, acuan: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Nama Standar</Label>
              <Input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Deskripsi</Label>
              <Textarea
                rows={3}
                value={form.deskripsi}
                onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
              />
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
