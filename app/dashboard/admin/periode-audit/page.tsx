"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  deletePeriodeAudit,
  listPeriodeAkademik,
  listPeriodeAudit,
  savePeriodeAudit,
} from "@/lib/firestore-service";
import type {
  PeriodeAkademikDoc,
  PeriodeAuditDoc,
  StatusPeriodeAudit,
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

export default function AdminPeriodeAuditPage() {
  const { authReady, user } = useFirebase();
  const [items, setItems] = useState<PeriodeAuditDoc[]>([]);
  const [periodeList, setPeriodeList] = useState<PeriodeAkademikDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    nama: "",
    periodeAkademikId: "",
    tanggalMulai: "",
    tanggalSelesai: "",
    batasTindakanKorektifHari: "14",
    status: "draft" as StatusPeriodeAudit,
    catatan: "",
  });

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const [pa, per] = await Promise.all([
        listPeriodeAudit(),
        listPeriodeAkademik(),
      ]);
      setItems(pa);
      setPeriodeList(per);
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    const t = setTimeout(() => { void loadData(); }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  async function handleSave() {
    if (!form.nama.trim() || !form.periodeAkademikId || !form.tanggalMulai || !form.tanggalSelesai) {
      toast.error("Nama, periode akademik, dan rentang tanggal wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      await savePeriodeAudit({
        id: editingId,
        nama: form.nama,
        periodeAkademikId: form.periodeAkademikId,
        tanggalMulai: form.tanggalMulai,
        tanggalSelesai: form.tanggalSelesai,
        batasTindakanKorektifHari: Number(form.batasTindakanKorektifHari) || 14,
        status: form.status,
        catatan: form.catatan,
        dibuatOleh: user?.uid,
      });
      toast.success("Periode audit disimpan.");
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
          <p className="text-sm font-medium text-slate-500">Admin / Periode Audit</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Periode Audit
          </h1>
        </div>
        <Button
          isDisabled={periodeList.length === 0}
          onPress={() => {
            setEditingId(undefined);
            setForm({
              nama: "",
              periodeAkademikId: periodeList[0]?.id || "",
              tanggalMulai: "",
              tanggalSelesai: "",
              batasTindakanKorektifHari: "14",
              status: "berjalan",
              catatan: "",
            });
            setOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus size={16} />
          <span>Tambah Periode Audit</span>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Nama Periode</th>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Batas Korektif</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Memuat periode audit...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Belum ada periode audit.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {item.nama}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.tanggalMulai} s/d {item.tanggalSelesai}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.batasTindakanKorektifHari} hari
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-sm border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
                      {item.status}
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
                            nama: item.nama,
                            periodeAkademikId: item.periodeAkademikId,
                            tanggalMulai: item.tanggalMulai,
                            tanggalSelesai: item.tanggalSelesai,
                            batasTindakanKorektifHari: String(item.batasTindakanKorektifHari),
                            status: item.status,
                            catatan: item.catatan || "",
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
                          await deletePeriodeAudit(item.id);
                          toast.success("Periode audit dihapus.");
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
            {editingId ? "Edit Periode Audit" : "Tambah Periode Audit"}
          </h2>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nama Periode Audit</Label>
              <Input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="AMI Ganjil 2026/2027"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Periode Akademik</Label>
              <Select
                aria-label="Periode Akademik"
                placeholder="Pilih periode akademik"
                className="w-full"
                selectedKey={form.periodeAkademikId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, periodeAkademikId: String(key) });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {periodeList.map((p) => (
                    <SelectItem key={p.id} id={p.id}>
                      {p.tahun} — {p.semester}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tanggal Mulai</Label>
                <Input
                  type="date"
                  value={form.tanggalMulai}
                  onChange={(e) => setForm({ ...form, tanggalMulai: e.target.value })}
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Batas Tindakan (hari)</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.batasTindakanKorektifHari}
                  onChange={(e) =>
                    setForm({ ...form, batasTindakanKorektifHari: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  aria-label="Status periode audit"
                  className="w-full"
                  selectedKey={form.status}
                  onSelectionChange={(key) => {
                    if (key == null) return;
                    setForm({
                      ...form,
                      status: String(key) as StatusPeriodeAudit,
                    });
                  }}
                >
                  <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem id="draft">Draft</SelectItem>
                    <SelectItem id="berjalan">Berjalan</SelectItem>
                    <SelectItem id="selesai">Selesai</SelectItem>
                    <SelectItem id="ditutup">Ditutup</SelectItem>
                  </SelectContent>
                </Select>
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
