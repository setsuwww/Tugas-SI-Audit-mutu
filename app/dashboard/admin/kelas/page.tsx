"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, Plus, Trash2, Users } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  addPendaftaran,
  deleteKelas,
  deletePendaftaran,
  listKelas,
  listMataKuliah,
  listPendaftaran,
  listPeriodeAkademik,
  listUsers,
  saveKelas,
} from "@/lib/firestore-service";
import type {
  KelasDoc,
  MataKuliahDoc,
  PendaftaranKelasDoc,
  PeriodeAkademikDoc,
  UserRecord,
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

export default function AdminKelasPage() {
  const { authReady, user } = useFirebase();
  const [kelasList, setKelasList] = useState<KelasDoc[]>([]);
  const [mkList, setMkList] = useState<MataKuliahDoc[]>([]);
  const [periodeList, setPeriodeList] = useState<PeriodeAkademikDoc[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [pendaftaranList, setPendaftaranList] = useState<PendaftaranKelasDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    mataKuliahId: "",
    periodeAkademikId: "",
    dosenId: "",
    namaKelas: "A",
    jadwal: "",
    kuota: "40",
  });

  const [enrollKelas, setEnrollKelas] = useState<KelasDoc | null>(null);
  const [selectedMhsId, setSelectedMhsId] = useState("");

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const [k, mk, per, u, pend] = await Promise.all([
        listKelas(),
        listMataKuliah(),
        listPeriodeAkademik(),
        listUsers(false),
        listPendaftaran(),
      ]);
      setKelasList(k);
      setMkList(mk);
      setPeriodeList(per);
      setUsers(u);
      setPendaftaranList(pend);
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    const t = setTimeout(() => { void loadData(); }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const dosenOptions = users.filter((u) => u.role === "dosen" || u.role === "admin");
  const mhsOptions = users.filter((u) => u.role === "mahasiswa");

  function openCreate() {
    setEditingId(undefined);
    setForm({
      mataKuliahId: mkList[0]?.id || "",
      periodeAkademikId: periodeList[0]?.id || "",
      dosenId: dosenOptions[0]?.uid || "",
      namaKelas: "A",
      jadwal: "",
      kuota: "40",
    });
    setOpen(true);
  }

  function openEdit(item: KelasDoc) {
    setEditingId(item.id);
    setForm({
      mataKuliahId: item.mataKuliahId,
      periodeAkademikId: item.periodeAkademikId,
      dosenId: item.dosenId,
      namaKelas: item.namaKelas,
      jadwal: item.jadwal || "",
      kuota: item.kuota ? String(item.kuota) : "40",
    });
    setOpen(true);
  }

  async function handleSave() {
    const mk = mkList.find((m) => m.id === form.mataKuliahId);
    const per = periodeList.find((p) => p.id === form.periodeAkademikId);
    const dosen = dosenOptions.find((d) => d.uid === form.dosenId);
    if (!mk || !per || !dosen || !form.namaKelas.trim()) {
      toast.error("Mata kuliah, periode, dosen, dan nama kelas wajib dipilih.");
      return;
    }
    setSaving(true);
    try {
      await saveKelas({
        id: editingId,
        mataKuliahId: mk.id,
        kodeMK: mk.kode,
        namaMK: mk.nama,
        sks: mk.sks,
        periodeAkademikId: per.id,
        tahunAkademik: per.tahun,
        semester: per.semester,
        prodiId: mk.prodiId,
        prodiNama: mk.prodiNama,
        namaKelas: form.namaKelas.trim(),
        jadwal: form.jadwal,
        kuota: Number(form.kuota) || 40,
        jumlahPertemuanRencana: 16,
        dosenId: dosen.uid,
        dosenNama: dosen.name,
      });
      toast.success("Kelas berhasil disimpan.");
      setOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan kelas.");
    } finally {
      setSaving(false);
    }
  }

  const activeEnrollments = enrollKelas
    ? pendaftaranList.filter((p) => p.kelasId === enrollKelas.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">Admin / Kelas</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Kelas Perkuliahan
          </h1>
        </div>
        <Button
          onPress={openCreate}
          className="gap-1.5"
          isDisabled={mkList.length === 0 || periodeList.length === 0 || dosenOptions.length === 0}
        >
          <Plus size={16} />
          <span>Tambah Kelas</span>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Mata Kuliah</th>
              <th className="px-4 py-3">Kelas</th>
              <th className="px-4 py-3">Dosen Pengampu</th>
              <th className="px-4 py-3">Periode</th>
              <th className="px-4 py-3">Mahasiswa</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Memuat data kelas...
                </td>
              </tr>
            ) : kelasList.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Belum ada kelas perkuliahan.
                </td>
              </tr>
            ) : (
              kelasList.map((k) => {
                const countMhs = pendaftaranList.filter((p) => p.kelasId === k.id).length;
                return (
                  <tr key={k.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{k.namaMK}</p>
                      <p className="text-xs text-slate-500">
                        {k.kodeMK} • {k.sks} SKS • {k.prodiNama || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">
                      {k.namaKelas}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{k.dosenNama}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {k.tahunAkademik || "—"} ({k.semester || "—"})
                    </td>
                    <td className="px-4 py-3 text-slate-600">{countMhs} terdaftar</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onPress={() => {
                            setEnrollKelas(k);
                            setSelectedMhsId(mhsOptions[0]?.uid || "");
                          }}
                          className="gap-1"
                        >
                          <Users size={14} />
                          <span>Peserta</span>
                        </Button>
                        <Button variant="outline" size="sm" onPress={() => openEdit(k)}>
                          <Edit2 size={14} />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onPress={async () => {
                            await deleteKelas(k.id);
                            toast.success("Kelas dihapus.");
                            await loadData();
                          }}
                        >
                          <Trash2 size={14} className="text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Form Dialog */}
      <Dialog isOpen={open} onOpenChange={setOpen}>
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? "Edit Kelas" : "Tambah Kelas"}
          </h2>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Mata Kuliah</Label>
              <Select
                aria-label="Mata Kuliah"
                placeholder="Pilih mata kuliah"
                className="w-full"
                selectedKey={form.mataKuliahId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, mataKuliahId: String(key) });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {mkList.map((m) => (
                    <SelectItem key={m.id} id={m.id}>
                      {m.kode} — {m.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
            <div className="space-y-1.5">
              <Label>Dosen Pengampu</Label>
              <Select
                aria-label="Dosen Pengampu"
                placeholder="Pilih dosen pengampu"
                className="w-full"
                selectedKey={form.dosenId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, dosenId: String(key) });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {dosenOptions.map((d) => (
                    <SelectItem key={d.uid} id={d.uid}>
                      {d.name} ({d.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nama Kelas</Label>
                <Input
                  value={form.namaKelas}
                  onChange={(e) => setForm({ ...form, namaKelas: e.target.value })}
                  placeholder="A"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kuota</Label>
                <Input
                  type="number"
                  value={form.kuota}
                  onChange={(e) => setForm({ ...form, kuota: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Jadwal</Label>
              <Input
                value={form.jadwal}
                onChange={(e) => setForm({ ...form, jadwal: e.target.value })}
                placeholder="Senin, 08.00 - 10.30 WIB"
              />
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

      {/* Peserta Dialog */}
      <Dialog
        isOpen={Boolean(enrollKelas)}
        onOpenChange={(v) => {
          if (!v) setEnrollKelas(null);
        }}
      >
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Peserta Kelas {enrollKelas?.kodeMK} ({enrollKelas?.namaKelas})
          </h2>
          <div className="flex gap-2">
            <Select
              aria-label="Pilih mahasiswa"
              placeholder="Pilih mahasiswa"
              className="flex-1"
              isDisabled={mhsOptions.length === 0}
              selectedKey={mhsOptions.length === 0 ? "__empty__" : selectedMhsId || null}
              onSelectionChange={(key) => {
                if (key == null || String(key) === "__empty__") {
                  setSelectedMhsId("");
                  return;
                }
                setSelectedMhsId(String(key));
              }}
            >
              <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {mhsOptions.length === 0 ? (
                  <SelectItem id="__empty__">Belum ada akun mahasiswa</SelectItem>
                ) : (
                  mhsOptions.map((m) => (
                    <SelectItem key={m.uid} id={m.uid}>
                      {m.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <Button
              isDisabled={!selectedMhsId || !enrollKelas}
              onPress={async () => {
                if (!enrollKelas || !selectedMhsId) return;
                const mhs = mhsOptions.find((m) => m.uid === selectedMhsId);
                await addPendaftaran(enrollKelas.id, selectedMhsId, mhs?.name);
                toast.success("Mahasiswa ditambahkan ke kelas.");
                await loadData();
              }}
            >
              Daftarkan
            </Button>
          </div>
          <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-sm border border-slate-200">
            {activeEnrollments.length === 0 ? (
              <p className="p-4 text-center text-sm text-slate-500">
                Belum ada mahasiswa terdaftar.
              </p>
            ) : (
              activeEnrollments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3 py-2 text-sm"
                >
                  <span>{p.mahasiswaNama || p.mahasiswaId}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await deletePendaftaran(p.id);
                      toast.success("Peserta dihapus.");
                      await loadData();
                    }}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
