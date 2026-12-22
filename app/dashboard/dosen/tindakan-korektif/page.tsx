"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Clock3,
  ExternalLink,
  Plus,
  Send,
  Trash2,
  Wrench,
} from "lucide-react";

import { useFirebase } from "@/components/firebase/firebase-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createBukti,
  createOrSaveTindakan,
  deleteBukti,
  listBukti,
  listTemuan,
  listTindakan,
  listVerifikasi,
  updatePelaksanaanTindakan,
  where,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  STATUS_TINDAKAN_LABELS,
  type BuktiDoc,
  type TemuanDoc,
  type TindakanKorektifDoc,
  type VerifikasiDoc,
} from "@/lib/sipmi-types";

function badgeClass(status: string) {
  if (["selesai", "disetujui"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["diajukan", "dikerjakan"].includes(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "ditolak") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export default function DosenTindakanKorektifPage() {
  const { user, profile } = useFirebase();
  const [temuanList, setTemuanList] = useState<TemuanDoc[]>([]);
  const [tindakanList, setTindakanList] = useState<TindakanKorektifDoc[]>([]);
  const [buktiList, setBuktiList] = useState<BuktiDoc[]>([]);
  const [verifikasiList, setVerifikasiList] = useState<VerifikasiDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedTemuanId, setSelectedTemuanId] = useState<string>("");
  const [planForm, setPlanForm] = useState({
    akarMasalah: "",
    koreksi: "",
    tindakanPencegahan: "",
    batasWaktu: "",
  });
  const [savingPlan, setSavingPlan] = useState(false);

  const [execNotes, setExecNotes] = useState<Record<string, string>>({});
  const [buktiForms, setBuktiForms] = useState<
    Record<string, { namaFile: string; url: string }>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const isAdmin = profile.role === "admin";
      const [tmn, tk, bkt, ver] = await Promise.all([
        listTemuan(isAdmin ? [] : [where("dosenId", "==", user.uid)]),
        listTindakan(
          isAdmin ? [] : [where("penanggungJawabId", "==", user.uid)],
        ),
        listBukti(isAdmin ? [] : [where("ownerId", "==", user.uid)]),
        listVerifikasi(isAdmin ? [] : [where("dosenId", "==", user.uid)]),
      ]);
      setTemuanList(tmn);
      setTindakanList(tk);
      setBuktiList(bkt.filter((b) => b.kategoriBukti === "perbaikan"));
      setVerifikasiList(ver);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal memuat tindakan korektif.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const temuanWithoutAction = temuanList.filter(
    (t) =>
      t.status !== "ditutup" &&
      !tindakanList.some((tk) => tk.temuanId === t.id),
  );

  async function handleSaveNewPlan(status: "draft" | "diajukan") {
    if (!user || !profile) return;
    const temuan = temuanList.find((t) => t.id === selectedTemuanId);
    if (!temuan) {
      toast.error("Pilih temuan yang akan dibuatkan rencana tindakan.");
      return;
    }
    if (
      planForm.akarMasalah.trim().length < 5 ||
      planForm.koreksi.trim().length < 5 ||
      !planForm.batasWaktu
    ) {
      toast.error("Lengkapi akar masalah, koreksi, dan batas waktu.");
      return;
    }
    setSavingPlan(true);
    try {
      await createOrSaveTindakan({
        temuan,
        dosenUid: user.uid,
        dosenNama: profile.name,
        akarMasalah: planForm.akarMasalah,
        koreksi: planForm.koreksi,
        tindakanPencegahan: planForm.tindakanPencegahan,
        batasWaktu: planForm.batasWaktu,
        status,
      });
      setSelectedTemuanId("");
      setPlanForm({
        akarMasalah: "",
        koreksi: "",
        tindakanPencegahan: "",
        batasWaktu: "",
      });
      toast.success(
        status === "diajukan"
          ? "Rencana tindakan korektif diajukan ke auditor."
          : "Draft rencana tindakan disimpan.",
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan rencana.",
      );
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleResubmitDraft(tk: TindakanKorektifDoc) {
    if (!user || !profile) return;
    const temuan = temuanList.find((t) => t.id === tk.temuanId);
    if (!temuan) return;
    setBusyId(tk.id);
    try {
      await createOrSaveTindakan({
        existing: tk,
        temuan,
        dosenUid: user.uid,
        dosenNama: profile.name,
        akarMasalah: tk.akarMasalah,
        koreksi: tk.koreksi,
        tindakanPencegahan: tk.tindakanPencegahan,
        batasWaktu: tk.batasWaktu,
        status: "diajukan",
      });
      toast.success("Rencana diajukan ulang ke auditor.");
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengajukan rencana.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleExecution(
    tk: TindakanKorektifDoc,
    status: "dikerjakan" | "selesai",
  ) {
    if (!profile) return;
    setBusyId(tk.id);
    try {
      await updatePelaksanaanTindakan({
        tindakan: tk,
        dosenNama: profile.name,
        catatanPelaksanaan: execNotes[tk.id] ?? tk.catatanPelaksanaan ?? "",
        status,
      });
      toast.success(
        status === "selesai"
          ? "Perbaikan selesai dan dikirim untuk verifikasi auditor."
          : "Status diubah menjadi sedang dikerjakan.",
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memperbarui pelaksanaan.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddBuktiPerbaikan(tk: TindakanKorektifDoc) {
    if (!user || !profile) return;
    const bf = buktiForms[tk.id];
    if (!bf?.namaFile.trim() || !bf?.url.trim()) {
      toast.error("Nama bukti dan tautan URL wajib diisi.");
      return;
    }
    setBusyId(tk.id);
    try {
      await createBukti({
        kelasId: tk.kelasId,
        tindakanId: tk.id,
        ownerId: user.uid,
        diunggahOlehNama: profile.name,
        kategoriBukti: "perbaikan",
        tipe: "bukti_perbaikan",
        namaFile: bf.namaFile,
        url: bf.url,
      });
      setBuktiForms((p) => ({ ...p, [tk.id]: { namaFile: "", url: "" } }));
      toast.success("Bukti perbaikan ditambahkan.");
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menambah bukti perbaikan.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteBukti(id: string) {
    try {
      await deleteBukti(id);
      toast.success("Bukti dihapus.");
      setBuktiList((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus bukti.",
      );
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-slate-500">
          Panel Dosen / Tindakan Korektif
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Tindakan Korektif &amp; Bukti Perbaikan
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Susun rencana perbaikan, ajukan kepada auditor, laksanakan perbaikan,
          dan unggah bukti perbaikan. Penutupan temuan hanya dilakukan auditor.
        </p>
      </section>

      {temuanWithoutAction.length > 0 && (
        <section className="space-y-4 rounded-sm border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Plus size={16} />
            Buat Rencana Tindakan Korektif Baru
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Pilih Temuan Terbuka</Label>
              <Select
                aria-label="Pilih Temuan Terbuka"
                className="mt-1 w-full"
                selectedKey={selectedTemuanId || "__none__"}
                onSelectionChange={(key) =>
                  setSelectedTemuanId(
                    key == null || String(key) === "__none__"
                      ? ""
                      : String(key),
                  )
                }
              >
                <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem id="__none__">-- Pilih temuan --</SelectItem>
                  {temuanWithoutAction.map((t) => (
                    <SelectItem key={t.id} id={t.id}>
                      {t.kode} — {t.deskripsi.slice(0, 60)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Batas Waktu Penyelesaian</Label>
              <Input
                type="date"
                value={planForm.batasWaktu}
                onChange={(e) =>
                  setPlanForm((p) => ({ ...p, batasWaktu: e.target.value }))
                }
              />
            </div>
          </div>
          <div>
            <Label>Analisis Akar Masalah</Label>
            <textarea
              rows={2}
              value={planForm.akarMasalah}
              onChange={(e) =>
                setPlanForm((p) => ({ ...p, akarMasalah: e.target.value }))
              }
              placeholder="Mengapa ketidaksesuaian ini terjadi?"
              className="mt-1 w-full rounded-sm border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Tindakan Koreksi</Label>
              <textarea
                rows={2}
                value={planForm.koreksi}
                onChange={(e) =>
                  setPlanForm((p) => ({ ...p, koreksi: e.target.value }))
                }
                placeholder="Langkah perbaikan langsung..."
                className="mt-1 w-full rounded-sm border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <Label>Tindakan Pencegahan (opsional)</Label>
              <textarea
                rows={2}
                value={planForm.tindakanPencegahan}
                onChange={(e) =>
                  setPlanForm((p) => ({
                    ...p,
                    tindakanPencegahan: e.target.value,
                  }))
                }
                placeholder="Agar tidak terulang semester berikutnya..."
                className="mt-1 w-full rounded-sm border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              isDisabled={savingPlan}
              onPress={() => void handleSaveNewPlan("draft")}
            >
              Simpan Draft
            </Button>
            <Button
              size="sm"
              isDisabled={savingPlan}
              onPress={() => void handleSaveNewPlan("diajukan")}
            >
              <Send size={14} />
              Ajukan ke Auditor
            </Button>
          </div>
        </section>
      )}

      {loading ? (
        <div className="rounded-sm border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat tindakan korektif…
        </div>
      ) : tindakanList.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <Wrench className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Belum ada rencana tindakan korektif
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tindakanList.map((tk) => {
            const bukti = buktiList.filter((b) => b.tindakanId === tk.id);
            const verList = verifikasiList.filter(
              (v) => v.tindakanId === tk.id,
            );
            const bf = buktiForms[tk.id] ?? { namaFile: "", url: "" };

            return (
              <article
                key={tk.id}
                className="rounded-sm border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-semibold text-slate-500">
                      {tk.temuanKode ?? tk.temuanId}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Batas waktu: {formatTanggalId(tk.batasWaktu)}
                    </p>
                  </div>
                  <span
                    className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                      tk.status,
                    )}`}
                  >
                    {STATUS_TINDAKAN_LABELS[tk.status]}
                  </span>
                </div>

                <div className="mt-3 grid gap-3 text-sm md:grid-cols-3">
                  <div className="rounded-sm bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-500">
                      Akar Masalah
                    </p>
                    <p className="mt-1 text-slate-800">{tk.akarMasalah}</p>
                  </div>
                  <div className="rounded-sm bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-500">
                      Koreksi
                    </p>
                    <p className="mt-1 text-slate-800">{tk.koreksi}</p>
                  </div>
                  <div className="rounded-sm bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-500">
                      Pencegahan
                    </p>
                    <p className="mt-1 text-slate-800">
                      {tk.tindakanPencegahan || "—"}
                    </p>
                  </div>
                </div>

                {tk.catatanPersetujuan && (
                  <p className="mt-3 rounded-sm border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <span className="font-semibold">Catatan Auditor: </span>
                    {tk.catatanPersetujuan}
                  </p>
                )}

                {(tk.status === "draft" || tk.status === "ditolak") && (
                  <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                    <Button
                      size="sm"
                      isDisabled={busyId === tk.id}
                      onPress={() => void handleResubmitDraft(tk)}
                    >
                      <Send size={14} />
                      Ajukan ke Auditor
                    </Button>
                  </div>
                )}

                {(tk.status === "disetujui" || tk.status === "dikerjakan") && (
                  <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                    <div className="rounded-sm bg-slate-50 p-3.5">
                      <p className="text-xs font-semibold text-slate-700">
                        Bukti Perbaikan ({bukti.length})
                      </p>
                      {bukti.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {bukti.map((b) => (
                            <div
                              key={b.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <a
                                href={b.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-slate-800 hover:underline"
                              >
                                {b.namaFile}
                                <ExternalLink size={11} />
                              </a>
                              <button
                                type="button"
                                onClick={() => void handleDeleteBukti(b.id)}
                                className="text-slate-400 hover:text-red-600"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                        <Input
                          value={bf.namaFile}
                          onChange={(e) =>
                            setBuktiForms((p) => ({
                              ...p,
                              [tk.id]: { ...bf, namaFile: e.target.value },
                            }))
                          }
                          placeholder="Nama bukti perbaikan..."
                        />
                        <Input
                          type="url"
                          value={bf.url}
                          onChange={(e) =>
                            setBuktiForms((p) => ({
                              ...p,
                              [tk.id]: { ...bf, url: e.target.value },
                            }))
                          }
                          placeholder="https://drive.google.com/..."
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          isDisabled={busyId === tk.id}
                          onPress={() => void handleAddBuktiPerbaikan(tk)}
                        >
                          Tambah Bukti
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <Label>Catatan Pelaksanaan</Label>
                        <Input
                          value={
                            execNotes[tk.id] ?? tk.catatanPelaksanaan ?? ""
                          }
                          onChange={(e) =>
                            setExecNotes((p) => ({
                              ...p,
                              [tk.id]: e.target.value,
                            }))
                          }
                          placeholder="Uraikan perbaikan yang telah dilakukan..."
                        />
                      </div>
                      <div className="flex gap-2">
                        {tk.status === "disetujui" && (
                          <Button
                            size="sm"
                            variant="outline"
                            isDisabled={busyId === tk.id}
                            onPress={() =>
                              void handleExecution(tk, "dikerjakan")
                            }
                          >
                            <Clock3 size={14} />
                            Mulai Kerjakan
                          </Button>
                        )}
                        <Button
                          size="sm"
                          isDisabled={busyId === tk.id}
                          onPress={() => void handleExecution(tk, "selesai")}
                        >
                          <CheckCircle2 size={14} />
                          Ajukan Verifikasi
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {verList.length > 0 && (
                  <div className="mt-4 rounded-sm border border-slate-200 p-3 text-xs">
                    <p className="font-semibold text-slate-700">
                      Hasil Verifikasi Auditor
                    </p>
                    {verList.map((v) => (
                      <p key={v.id} className="mt-1 text-slate-600">
                        <span className="font-semibold uppercase">
                          {v.hasil.replace("_", " ")}
                        </span>{" "}
                        oleh {v.verifikatorNama ?? "Auditor"} — {v.catatan}
                      </p>
                    ))}
                  </div>
                )}

                {tk.riwayat && tk.riwayat.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Riwayat Tindakan
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                      {tk.riwayat.slice(-5).map((rw) => (
                        <li key={rw.id}>
                          <span className="font-medium text-slate-800">
                            {rw.aktor}
                          </span>{" "}
                          ({rw.peran}) — {rw.aksi} ·{" "}
                          <span className="text-slate-400">
                            {formatTanggalId(rw.waktu)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
