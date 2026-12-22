"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Layers, Plus, Trash2 } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  createAuditWithItems,
  deleteAudit,
  generateAuditMassal,
  listAudits,
  listInstrumen,
  listKelas,
  listPeriodeAudit,
  listStandarMutu,
  listUsers,
} from "@/lib/firestore-service";
import {
  STATUS_AUDIT_LABELS,
  type AuditDoc,
  type InstrumenDoc,
  type KelasDoc,
  type PeriodeAuditDoc,
  type StandarMutuDoc,
  type UserRecord,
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

export default function AdminAuditPage() {
  const { authReady, user, profile } = useFirebase();
  const [audits, setAudits] = useState<AuditDoc[]>([]);
  const [periodeList, setPeriodeList] = useState<PeriodeAuditDoc[]>([]);
  const [kelasList, setKelasList] = useState<KelasDoc[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [instrumenList, setInstrumenList] = useState<InstrumenDoc[]>([]);
  const [standarList, setStandarList] = useState<StandarMutuDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    periodeAuditId: "",
    kelasId: "",
    auditorId: "",
    tanggalAudit: "",
  });

  const [bulkPeriodeId, setBulkPeriodeId] = useState("");
  const [bulkTanggal, setBulkTanggal] = useState("");
  const [bulkAssignments, setBulkAssignments] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const [a, pa, k, u, ins, std] = await Promise.all([
        listAudits(),
        listPeriodeAudit(),
        listKelas(),
        listUsers(false),
        listInstrumen(),
        listStandarMutu(),
      ]);
      setAudits(a);
      setPeriodeList(pa);
      setKelasList(k);
      setUsers(u);
      setInstrumenList(ins);
      setStandarList(std);
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    const t = setTimeout(() => { void loadData(); }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const auditorOptions = users.filter(
    (u) => u.aktif && (u.role === "auditor" || u.role === "admin"),
  );

  async function handleCreate() {
    const pa = periodeList.find((p) => p.id === form.periodeAuditId);
    const k = kelasList.find((item) => item.id === form.kelasId);
    const aud = auditorOptions.find((u) => u.uid === form.auditorId);
    if (!pa || !k || !aud) {
      toast.error("Periode audit, kelas, dan auditor wajib dipilih.");
      return;
    }
    setSaving(true);
    try {
      await createAuditWithItems({
        periodeAuditId: pa.id,
        periodeAuditNama: pa.nama,
        batasTindakanKorektifHari: pa.batasTindakanKorektifHari,
        kelas: k,
        auditorId: aud.uid,
        auditorNama: aud.name,
        tanggalAudit: form.tanggalAudit || undefined,
        instrumenList,
        standarList,
      });
      toast.success("Audit dijadwalkan & checklist dibuat otomatis.");
      setOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat audit.");
    } finally {
      setSaving(false);
    }
  }

  function openBulkModal() {
    const defaultPeriode =
      periodeList.find((p) => p.status === "draft" || p.status === "berjalan") ??
      periodeList[0];
    setBulkPeriodeId(defaultPeriode?.id || "");
    setBulkTanggal("");
    const initAssign: Record<string, string> = {};
    for (const k of kelasList) {
      const candidate = auditorOptions.find((a) => a.uid !== k.dosenId);
      initAssign[k.id] = candidate?.uid || "";
    }
    setBulkAssignments(initAssign);
    setBulkOpen(true);
  }

  async function handleBulkGenerate() {
    if (!user) return;
    const pa = periodeList.find((p) => p.id === bulkPeriodeId);
    if (!pa) {
      toast.error("Pilih periode audit terlebih dahulu.");
      return;
    }

    const filteredKelas = kelasList.filter(
      (k) => k.periodeAkademikId === pa.periodeAkademikId,
    );
    const targetKelas = filteredKelas.length > 0 ? filteredKelas : kelasList;

    const assignments: Array<{ kelas: KelasDoc; auditor: UserRecord }> = [];
    for (const k of targetKelas) {
      const audId = bulkAssignments[k.id];
      const auditor = auditorOptions.find((a) => a.uid === audId);
      if (!auditor) continue;
      assignments.push({ kelas: k, auditor });
    }

    if (assignments.length === 0) {
      toast.error("Pilih minimal 1 kelas dengan auditor yang valid.");
      return;
    }

    setSaving(true);
    try {
      const res = await generateAuditMassal({
        periodeAudit: pa,
        assignments,
        instrumenList,
        standarList,
        tanggalAudit: bulkTanggal || undefined,
        actorId: user.uid,
        actorNama: profile?.name,
      });
      toast.success(
        `Berhasil generate ${res.createdAudits} audit & ${res.createdItems} item checklist (${res.skippedAudits} sudah ada).`,
      );
      setBulkOpen(false);
      await loadData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal melakukan generate massal.",
      );
    } finally {
      setSaving(false);
    }
  }

  const bulkSelectedPeriode = periodeList.find((p) => p.id === bulkPeriodeId);
  const bulkKelasPool = bulkSelectedPeriode
    ? (() => {
        const matched = kelasList.filter(
          (k) => k.periodeAkademikId === bulkSelectedPeriode.periodeAkademikId,
        );
        return matched.length > 0 ? matched : kelasList;
      })()
    : kelasList;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">Admin / Audit</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Manajemen Audit
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Buat jadwal audit per kelas atau jalankan Generate Audit Massal
            secara atomik. Checklist disalin otomatis dari instrumen aktif pada
            standar mutu aktif.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            isDisabled={
              periodeList.length === 0 ||
              kelasList.length === 0 ||
              auditorOptions.length === 0
            }
            onPress={openBulkModal}
            className="gap-1.5"
          >
            <Layers size={16} />
            <span>Generate Massal</span>
          </Button>
          <Button
            isDisabled={
              periodeList.length === 0 ||
              kelasList.length === 0 ||
              auditorOptions.length === 0
            }
            onPress={() => {
              setForm({
                periodeAuditId: periodeList[0]?.id || "",
                kelasId: kelasList[0]?.id || "",
                auditorId: auditorOptions[0]?.uid || "",
                tanggalAudit: "",
              });
              setOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus size={16} />
            <span>Jadwalkan Audit</span>
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-sm border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Kelas</th>
              <th className="px-4 py-3">Periode Audit</th>
              <th className="px-4 py-3">Auditor</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Skor</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Memuat data audit...
                </td>
              </tr>
            ) : audits.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Belum ada jadwal audit.
                </td>
              </tr>
            ) : (
              audits.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {a.kodeMK} — {a.namaMK} ({a.namaKelas})
                    </p>
                    <p className="text-xs text-slate-500">
                      Dosen: {a.dosenNama || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {a.periodeAuditNama}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {a.auditorNama || a.auditorId}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-sm border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {STATUS_AUDIT_LABELS[a.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {a.skor !== undefined ? a.skor : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={async () => {
                        try {
                          await deleteAudit(a.id);
                          toast.success("Audit dihapus.");
                          await loadData();
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Gagal menghapus audit.",
                          );
                        }
                      }}
                    >
                      <Trash2 size={14} className="text-red-600" />
                    </Button>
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
            Jadwalkan Audit Baru
          </h2>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Periode Audit</Label>
              <Select
                aria-label="Periode Audit"
                placeholder="Pilih periode audit"
                className="w-full"
                selectedKey={form.periodeAuditId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, periodeAuditId: String(key) });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {periodeList.map((p) => (
                    <SelectItem key={p.id} id={p.id}>
                      {p.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Kelas</Label>
              <Select
                aria-label="Kelas"
                placeholder="Pilih kelas"
                className="w-full"
                selectedKey={form.kelasId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, kelasId: String(key) });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {kelasList.map((k) => (
                    <SelectItem key={k.id} id={k.id}>
                      {k.kodeMK} — {k.namaMK} ({k.namaKelas}) • {k.dosenNama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Auditor</Label>
              <Select
                aria-label="Auditor"
                placeholder="Pilih auditor"
                className="w-full"
                selectedKey={form.auditorId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setForm({ ...form, auditorId: String(key) });
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {auditorOptions.map((u) => (
                    <SelectItem key={u.uid} id={u.uid}>
                      {u.name} ({u.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tanggal Audit</Label>
              <Input
                type="date"
                value={form.tanggalAudit}
                onChange={(e) => setForm({ ...form, tanggalAudit: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onPress={() => setOpen(false)}>
              Batal
            </Button>
            <Button isDisabled={saving} onPress={() => void handleCreate()}>
              {saving ? "Menjadwalkan..." : "Simpan Jadwal"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog isOpen={bulkOpen} onOpenChange={setBulkOpen}>
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Generate Audit Massal
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              1 kelas hanya mendapat 1 audit per periode (ID komposit). Auditor
              tidak boleh mengaudit kelas yang diampunya sendiri.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Periode Audit</Label>
              <Select
                aria-label="Periode Audit Massal"
                placeholder="Pilih periode audit"
                className="w-full"
                selectedKey={bulkPeriodeId || null}
                onSelectionChange={(key) => {
                  if (key == null) return;
                  setBulkPeriodeId(String(key));
                }}
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {periodeList.map((p) => (
                    <SelectItem key={p.id} id={p.id}>
                      {p.nama} ({p.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tanggal Audit Default</Label>
              <Input
                type="date"
                value={bulkTanggal}
                onChange={(e) => setBulkTanggal(e.target.value)}
              />
            </div>
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto rounded-sm border border-slate-200 p-3">
            {bulkKelasPool.map((k) => {
              const eligibleAuditors = auditorOptions.filter(
                (a) => a.uid !== k.dosenId,
              );
              const alreadyExists = audits.some(
                (a) =>
                  a.periodeAuditId === bulkPeriodeId && a.kelasId === k.id,
              );
              return (
                <div
                  key={k.id}
                  className="flex flex-col justify-between gap-2 rounded-sm bg-slate-50 p-2.5 sm:flex-row sm:items-center"
                >
                  <div className="text-xs">
                    <p className="font-semibold text-slate-900">
                      {k.kodeMK} — {k.namaMK} ({k.namaKelas})
                    </p>
                    <p className="text-slate-500">
                      Dosen: {k.dosenNama}
                      {alreadyExists ? " · Sudah ada audit" : ""}
                    </p>
                  </div>
                  <Select
                    aria-label={`Auditor untuk ${k.kodeMK} ${k.namaKelas}`}
                    className="w-full sm:w-44"
                    isDisabled={alreadyExists}
                    selectedKey={bulkAssignments[k.id] || "__skip__"}
                    onSelectionChange={(key) =>
                      setBulkAssignments((prev) => ({
                        ...prev,
                        [k.id]:
                          key == null || String(key) === "__skip__"
                            ? ""
                            : String(key),
                      }))
                    }
                  >
                    <SelectTrigger
                      size="sm"
                      className="rounded-sm border border-slate-200 bg-white px-2.5 text-xs font-normal text-slate-900"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem id="__skip__">-- Lewati --</SelectItem>
                      {eligibleAuditors.map((u) => (
                        <SelectItem key={u.uid} id={u.uid}>
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onPress={() => setBulkOpen(false)}>
              Batal
            </Button>
            <Button isDisabled={saving} onPress={() => void handleBulkGenerate()}>
              {saving ? "Memproses..." : "Jalankan Generate"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
