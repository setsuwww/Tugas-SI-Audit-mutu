"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  deleteInstrumen,
  listInstrumen,
  listStandarMutu,
  saveInstrumen,
} from "@/lib/firestore-service";
import type {
  InstrumenDoc,
  KategoriInstrumen,
  StandarMutuDoc,
} from "@/lib/sipmi-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const KATEGORI_OPTS: KategoriInstrumen[] = [
  "rps",
  "pelaksanaan",
  "kehadiran",
  "penilaian",
  "evaluasi",
  "lainnya",
];

export default function AdminInstrumenPage() {
  const { authReady, user } = useFirebase();
  const [items, setItems] = useState<InstrumenDoc[]>([]);
  const [standarList, setStandarList] = useState<StandarMutuDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    standarId: "",
    kode: "",
    kategori: "rps" as KategoriInstrumen,
    pertanyaan: "",
    panduanBukti: "",
    bobot: "2",
    wajibBukti: true,
    urutan: "1",
    aktif: true,
  });

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const [ins, std] = await Promise.all([listInstrumen(), listStandarMutu()]);
      setItems(ins.sort((a, b) => a.urutan - b.urutan));
      setStandarList(std);
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    const t = setTimeout(() => { void loadData(); }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  async function handleSave() {
    if (!form.standarId || !form.kode.trim() || form.pertanyaan.trim().length < 5) {
      toast.error("Standar mutu, kode, dan pertanyaan wajib diisi.");
      return;
    }
    const std = standarList.find((s) => s.id === form.standarId);
    setSaving(true);
    try {
      await saveInstrumen({
        id: editingId,
        standarId: form.standarId,
        standarKode: std?.kode,
        kode: form.kode,
        kategori: form.kategori,
        pertanyaan: form.pertanyaan,
        panduanBukti: form.panduanBukti,
        bobot: Number(form.bobot) || 1,
        wajibBukti: form.wajibBukti,
        urutan: Number(form.urutan) || 0,
        aktif: form.aktif,
      });
      toast.success("Instrumen disimpan.");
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
          <p className="text-sm font-medium text-slate-500">Admin / Instrumen</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Instrumen Audit
          </h1>
        </div>
        <Button
          isDisabled={standarList.length === 0}
          onPress={() => {
            setEditingId(undefined);
            setForm({
              standarId: standarList[0]?.id || "",
              kode: "",
              kategori: "rps",
              pertanyaan: "",
              panduanBukti: "",
              bobot: "2",
              wajibBukti: true,
              urutan: String(items.length + 1),
              aktif: true,
            });
            setOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus size={16} />
          <span>Tambah Instrumen</span>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3">Pertanyaan</th>
              <th className="px-4 py-3">Bobot</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Memuat instrumen...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Belum ada instrumen audit.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                    {item.kode}
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-600">
                    {item.kategori}
                  </td>
                  <td className="px-4 py-3 text-slate-900">
                    <p>{item.pertanyaan}</p>
                    {item.panduanBukti && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Bukti: {item.panduanBukti}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.bobot}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onPress={() => {
                          setEditingId(item.id);
                          setForm({
                            standarId: item.standarId,
                            kode: item.kode,
                            kategori: item.kategori,
                            pertanyaan: item.pertanyaan,
                            panduanBukti: item.panduanBukti || "",
                            bobot: String(item.bobot),
                            wajibBukti: item.wajibBukti,
                            urutan: String(item.urutan),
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
                            await deleteInstrumen(item.id);
                            toast.success("Instrumen dihapus.");
                            await loadData();
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Gagal menghapus instrumen.",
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
            {editingId ? "Edit Instrumen" : "Tambah Instrumen"}
          </h2>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Standar Mutu</Label>
              <Select
                aria-label="Standar Mutu"
                placeholder="Pilih standar mutu"
                className="w-full"
                selectedKey={form.standarId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, standarId: String(key) });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {standarList.map((s) => (
                    <SelectItem key={s.id} id={s.id}>
                      {s.kode} — {s.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Kode</Label>
                <Input
                  value={form.kode}
                  onChange={(e) => setForm({ ...form, kode: e.target.value })}
                  placeholder="INS-RPS-01"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <Select
                  aria-label="Kategori instrumen"
                  className="w-full"
                  selectedKey={form.kategori}
                  onSelectionChange={(key) => {
                    if (key == null) return;
                    setForm({
                      ...form,
                      kategori: String(key) as KategoriInstrumen,
                    });
                  }}
                >
                  <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal capitalize text-slate-900">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {KATEGORI_OPTS.map((k) => (
                      <SelectItem key={k} id={k} className="capitalize">
                        {k}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Pertanyaan Checklist</Label>
              <Textarea
                rows={3}
                value={form.pertanyaan}
                onChange={(e) => setForm({ ...form, pertanyaan: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Panduan Bukti</Label>
              <Input
                value={form.panduanBukti}
                onChange={(e) => setForm({ ...form, panduanBukti: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Bobot</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.bobot}
                  onChange={(e) => setForm({ ...form, bobot: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Urutan</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.urutan}
                  onChange={(e) => setForm({ ...form, urutan: e.target.value })}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.wajibBukti}
                onChange={(e) => setForm({ ...form, wajibBukti: e.target.checked })}
              />
              Wajib lampirkan bukti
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
