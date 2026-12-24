"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader,
  PencilLine,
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
  KATEGORI_TEMUAN_LABELS,
  STATUS_TINDAKAN_LABELS,
  type BuktiDoc,
  type TemuanDoc,
  type TindakanKorektifDoc,
  type VerifikasiDoc,
} from "@/lib/sipmi-types";

type PlanFormState = {
  akarMasalah: string;
  koreksi: string;
  tindakanPencegahan: string;
  batasWaktu: string;
};

const EMPTY_PLAN_FORM: PlanFormState = {
  akarMasalah: "",
  koreksi: "",
  tindakanPencegahan: "",
  batasWaktu: "",
};

function badgeClass(status: string) {
  if (["selesai", "disetujui", "efektif"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["diajukan", "dikerjakan", "observasi"].includes(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (["ditolak", "mayor", "belum_efektif"].includes(status)) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function validatePlanForm(form: PlanFormState): string | null {
  if (form.akarMasalah.trim().length < 5) {
    return "Analisis akar masalah minimal 5 karakter.";
  }
  if (form.koreksi.trim().length < 5) {
    return "Tindakan koreksi minimal 5 karakter.";
  }
  if (!form.batasWaktu || form.batasWaktu.trim().length < 4) {
    return "Batas waktu penyelesaian wajib diisi.";
  }
  return null;
}

export default function DosenTindakanKorektifPage() {
  const { user, profile } = useFirebase();
  const [temuanList, setTemuanList] = useState<TemuanDoc[]>([]);
  const [tindakanList, setTindakanList] = useState<TindakanKorektifDoc[]>([]);
  const [buktiList, setBuktiList] = useState<BuktiDoc[]>([]);
  const [verifikasiList, setVerifikasiList] = useState<VerifikasiDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedTemuanId, setSelectedTemuanId] = useState<string>("");
  const [planForm, setPlanForm] = useState<PlanFormState>(EMPTY_PLAN_FORM);
  const [savingPlan, setSavingPlan] = useState(false);
  const [savingAction, setSavingAction] = useState<"draft" | "diajukan" | null>(
    null,
  );

  const [editingTkId, setEditingTkId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<PlanFormState>(EMPTY_PLAN_FORM);

  const [execNotes, setExecNotes] = useState<Record<string, string>>({});
  const [buktiForms, setBuktiForms] = useState<
    Record<string, { namaFile: string; url: string }>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const appliedQueryRef = useRef(false);
  const createSectionRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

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

  // Baca ?temuanId=... dari window.location.search agar aman dengan cacheComponents Next.js 16
  useEffect(() => {
    if (loading || appliedQueryRef.current) return;
    const requestedTemuanId =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("temuanId")?.trim() ?? ""
        : "";
    if (!requestedTemuanId) {
      appliedQueryRef.current = true;
      return;
    }

    const matchedTemuan = temuanList.find((t) => t.id === requestedTemuanId);
    const existingTk = tindakanList.find(
      (tk) => tk.temuanId === requestedTemuanId,
    );

    appliedQueryRef.current = true;
    const timer = setTimeout(() => {
      if (existingTk) {
        setHighlightedId(existingTk.id);
        if (existingTk.status === "draft" || existingTk.status === "ditolak") {
          setEditingTkId(existingTk.id);
          setEditForm({
            akarMasalah: existingTk.akarMasalah,
            koreksi: existingTk.koreksi,
            tindakanPencegahan: existingTk.tindakanPencegahan ?? "",
            batasWaktu: existingTk.batasWaktu,
          });
        }
        cardRefs.current[existingTk.id]?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      } else if (matchedTemuan && matchedTemuan.status !== "ditutup") {
        setSelectedTemuanId(matchedTemuan.id);
        setPlanForm((prev) => ({
          ...prev,
          batasWaktu: prev.batasWaktu || matchedTemuan.tenggat || "",
        }));
        setHighlightedId("create-form");
        createSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [loading, temuanList, tindakanList]);

  const temuanWithoutAction = temuanList.filter(
    (t) =>
      t.status !== "ditutup" &&
      !tindakanList.some((tk) => tk.temuanId === t.id),
  );

  const selectedTemuan = temuanWithoutAction.find(
    (t) => t.id === selectedTemuanId,
  );

  function handleSelectTemuan(nextId: string) {
    setSelectedTemuanId(nextId);
    const target = temuanWithoutAction.find((t) => t.id === nextId);
    if (target?.tenggat) {
      setPlanForm((prev) => ({
        ...prev,
        batasWaktu: prev.batasWaktu || target.tenggat || "",
      }));
    }
  }

  function startEditPlan(tk: TindakanKorektifDoc) {
    setEditingTkId(tk.id);
    setEditForm({
      akarMasalah: tk.akarMasalah,
      koreksi: tk.koreksi,
      tindakanPencegahan: tk.tindakanPencegahan ?? "",
      batasWaktu: tk.batasWaktu,
    });
  }

  async function handleSaveNewPlan(status: "draft" | "diajukan") {
    if (!user || !profile) return;
    const temuan = temuanList.find((t) => t.id === selectedTemuanId);
    if (!temuan) {
      toast.error("Pilih temuan yang akan dibuatkan rencana tindakan.");
      return;
    }
    const validationError = validatePlanForm(planForm);
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setSavingPlan(true);
    setSavingAction(status);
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
      setPlanForm(EMPTY_PLAN_FORM);
      setHighlightedId(null);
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
      setSavingAction(null);
    }
  }

  async function handleSaveEditedPlan(
    tk: TindakanKorektifDoc,
    status: "draft" | "diajukan",
  ) {
    if (!user || !profile) return;
    const temuan = temuanList.find((t) => t.id === tk.temuanId);
    if (!temuan) {
      toast.error("Data temuan terkait tidak ditemukan.");
      return;
    }
    const validationError = validatePlanForm(editForm);
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setBusyId(tk.id);
    setBusyAction(`edit-${status}`);
    try {
      await createOrSaveTindakan({
        existing: tk,
        temuan,
        dosenUid: user.uid,
        dosenNama: profile.name,
        akarMasalah: editForm.akarMasalah,
        koreksi: editForm.koreksi,
        tindakanPencegahan: editForm.tindakanPencegahan,
        batasWaktu: editForm.batasWaktu,
        status,
      });
      setEditingTkId(null);
      toast.success(
        status === "diajukan"
          ? "Rencana yang diperbaiki telah diajukan ulang ke auditor."
          : "Perubahan draft rencana berhasil disimpan.",
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan revisi rencana.",
      );
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  }

  async function handleQuickResubmit(tk: TindakanKorektifDoc) {
    if (!user || !profile) return;
    const temuan = temuanList.find((t) => t.id === tk.temuanId);
    if (!temuan) {
      toast.error("Data temuan terkait tidak ditemukan.");
      return;
    }
    const validationError = validatePlanForm({
      akarMasalah: tk.akarMasalah,
      koreksi: tk.koreksi,
      tindakanPencegahan: tk.tindakanPencegahan ?? "",
      batasWaktu: tk.batasWaktu,
    });
    if (validationError) {
      toast.error(validationError);
      startEditPlan(tk);
      return;
    }
    setBusyId(tk.id);
    setBusyAction("resubmit");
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
      toast.success("Rencana diajukan ke auditor.");
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengajukan rencana.",
      );
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  }

  async function handleExecution(
    tk: TindakanKorektifDoc,
    status: "dikerjakan" | "selesai",
  ) {
    if (!profile) return;
    const note = (execNotes[tk.id] ?? tk.catatanPelaksanaan ?? "").trim();
    const linkedBukti = buktiList.filter((b) => b.tindakanId === tk.id);
    if (status === "selesai") {
      if (linkedBukti.length === 0) {
        toast.error(
          "Tambahkan minimal 1 tautan bukti perbaikan sebelum mengajukan verifikasi.",
        );
        return;
      }
      if (note.length < 5) {
        toast.error("Isi catatan pelaksanaan perbaikan minimal 5 karakter.");
        return;
      }
    }
    setBusyId(tk.id);
    setBusyAction(`exec-${status}`);
    try {
      await updatePelaksanaanTindakan({
        tindakan: tk,
        dosenNama: profile.name,
        catatanPelaksanaan: note,
        status,
      });
      toast.success(
        status === "selesai"
          ? "Perbaikan dikirim untuk verifikasi akhir auditor."
          : "Status diubah menjadi sedang dikerjakan.",
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memperbarui pelaksanaan.",
      );
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  }

  async function handleAddBuktiPerbaikan(tk: TindakanKorektifDoc) {
    if (!user || !profile) return;
    const bf = buktiForms[tk.id];
    const namaFile = bf?.namaFile.trim() ?? "";
    const url = bf?.url.trim() ?? "";
    if (!namaFile || !url) {
      toast.error("Nama bukti dan tautan URL wajib diisi.");
      return;
    }
    if (!isValidHttpUrl(url)) {
      toast.error(
        "Tautan bukti harus berupa URL valid yang diawali https:// atau http://.",
      );
      return;
    }
    setBusyId(tk.id);
    setBusyAction("add-bukti");
    try {
      await createBukti({
        kelasId: tk.kelasId,
        tindakanId: tk.id,
        ownerId: user.uid,
        diunggahOlehNama: profile.name,
        kategoriBukti: "perbaikan",
        tipe: "bukti_perbaikan",
        namaFile,
        url,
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
      setBusyAction(null);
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
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Panel Dosen / Tindakan Korektif
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Tindakan Korektif &amp; Bukti Perbaikan
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Susun rencana perbaikan, ajukan ke auditor untuk disetujui, lalu
            unggah bukti perbaikan dan catatan pelaksanaan untuk verifikasi akhir.
          </p>
        </div>
        <Link
          href="/dashboard/dosen/temuan"
          className="inline-flex w-fit items-center gap-1.5 rounded-sm border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={14} />
          Kembali ke Temuan
        </Link>
      </section>

      {!loading && temuanWithoutAction.length > 0 && (
        <section
          ref={createSectionRef}
          className={`space-y-4 rounded-sm border bg-white p-5 transition-colors ${
            highlightedId === "create-form"
              ? "border-slate-900 ring-1 ring-slate-900/15"
              : "border-slate-200"
          }`}
        >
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
                  handleSelectTemuan(
                    key == null || String(key) === "__none__"
                      ? ""
                      : String(key),
                  )
                }
              >
                <SelectTrigger>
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
                className="mt-1"
                value={planForm.batasWaktu}
                onChange={(e) =>
                  setPlanForm((p) => ({ ...p, batasWaktu: e.target.value }))
                }
              />
            </div>
          </div>

          {selectedTemuan && (
            <div className="rounded-sm border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-slate-900">
                    {selectedTemuan.kode}
                  </span>
                  <span
                    className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                      selectedTemuan.kategori,
                    )}`}
                  >
                    {KATEGORI_TEMUAN_LABELS[selectedTemuan.kategori]}
                  </span>
                </div>
                <span className="text-slate-500">
                  Tenggat temuan: {formatTanggalId(selectedTemuan.tenggat)}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-800">
                {selectedTemuan.deskripsi}
              </p>
              {selectedTemuan.rekomendasi && (
                <p className="mt-1.5 text-slate-600">
                  <span className="font-semibold text-slate-700">
                    Rekomendasi auditor:{" "}
                  </span>
                  {selectedTemuan.rekomendasi}
                </p>
              )}
            </div>
          )}

          <div>
            <Label>Akar Masalah</Label>
            <textarea
              rows={2}
              value={planForm.akarMasalah}
              onChange={(e) =>
                setPlanForm((p) => ({ ...p, akarMasalah: e.target.value }))
              }
              placeholder="Mengapa ketidaksesuaian ini terjadi? (minimal 5 karakter)"
              className="mt-1 w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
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
                placeholder="Langkah perbaikan langsung yang akan dilakukan..."
                className="mt-1 w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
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
                className="mt-1 w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              isDisabled={savingPlan}
              onPress={() => void handleSaveNewPlan("draft")}
            >
              {savingPlan && savingAction === "draft" && (
                <Loader className="size-3.5 animate-spin" />
              )}
              Simpan Draft
            </Button>
            <Button
              size="sm"
              isDisabled={savingPlan}
              onPress={() => void handleSaveNewPlan("diajukan")}
            >
              {savingPlan && savingAction === "diajukan" ? (
                <Loader className="size-3.5 animate-spin" />
              ) : (
                <Send size={14} />
              )}
              Ajukan ke Auditor
            </Button>
          </div>
        </section>
      )}

      {!loading && temuanWithoutAction.length === 0 && tindakanList.length > 0 && (
        <div className="rounded-sm border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          Seluruh temuan terbuka Anda sudah memiliki rencana tindakan korektif.
          Anda dapat mengedit rencana yang berstatus Draft/Ditolak atau mengunggah
          bukti perbaikan pada rencana yang sudah disetujui auditor di bawah ini.
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-8 text-sm text-slate-500">
          <Loader className="size-4 animate-spin text-slate-600" />
          Memuat tindakan korektif…
        </div>
      ) : tindakanList.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <Wrench className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Belum ada rencana tindakan korektif
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {temuanWithoutAction.length > 0
              ? "Pilih temuan pada formulir di atas untuk membuat dan mengajukan rencana perbaikan."
              : "Belum ada temuan audit terbuka yang memerlukan rencana tindakan korektif saat ini."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tindakanList.map((tk) => {
            const linkedTemuan = temuanList.find((t) => t.id === tk.temuanId);
            const bukti = buktiList.filter((b) => b.tindakanId === tk.id);
            const verList = verifikasiList.filter(
              (v) => v.tindakanId === tk.id,
            );
            const isVerifiedEffective = verList.some(
              (v) => v.hasil === "efektif",
            );
            const latestVer =
              verList.length > 0 ? verList[verList.length - 1] : null;
            const bf = buktiForms[tk.id] ?? { namaFile: "", url: "" };
            const isEditing = editingTkId === tk.id;

            return (
              <article
                key={tk.id}
                ref={(el) => {
                  cardRefs.current[tk.id] = el;
                }}
                className={`rounded-sm border bg-white p-5 transition-colors ${
                  highlightedId === tk.id
                    ? "border-slate-900 ring-1 ring-slate-900/15"
                    : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-xs font-semibold text-slate-900">
                        {tk.temuanKode ?? tk.temuanId}
                      </p>
                      {linkedTemuan && (
                        <span
                          className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                            linkedTemuan.kategori,
                          )}`}
                        >
                          {KATEGORI_TEMUAN_LABELS[linkedTemuan.kategori]}
                        </span>
                      )}
                    </div>
                    {linkedTemuan && (
                      <p className="mt-1.5 text-sm text-slate-700">
                        {linkedTemuan.deskripsi}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-500">
                      Batas waktu: {formatTanggalId(tk.batasWaktu)}
                    </p>
                  </div>
                  <span
                    className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                      tk.status,
                    )}`}
                  >
                    {isVerifiedEffective
                      ? "Terverifikasi Efektif"
                      : STATUS_TINDAKAN_LABELS[tk.status]}
                  </span>
                </div>

                {isEditing ? (
                  <div className="mt-4 space-y-3 rounded-sm border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold text-slate-800">
                      Perbaiki Rencana Tindakan Korektif
                    </p>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <Label>Batas Waktu Penyelesaian</Label>
                        <Input
                          type="date"
                          className="mt-1 bg-white"
                          value={editForm.batasWaktu}
                          onChange={(e) =>
                            setEditForm((p) => ({
                              ...p,
                              batasWaktu: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <Label>Akar Masalah</Label>
                      <textarea
                        rows={2}
                        value={editForm.akarMasalah}
                        onChange={(e) =>
                          setEditForm((p) => ({
                            ...p,
                            akarMasalah: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                      />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <Label>Tindakan Koreksi</Label>
                        <textarea
                          rows={2}
                          value={editForm.koreksi}
                          onChange={(e) =>
                            setEditForm((p) => ({
                              ...p,
                              koreksi: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <Label>Tindakan Pencegahan (opsional)</Label>
                        <textarea
                          rows={2}
                          value={editForm.tindakanPencegahan}
                          onChange={(e) =>
                            setEditForm((p) => ({
                              ...p,
                              tindakanPencegahan: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-400 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        isDisabled={busyId === tk.id}
                        onPress={() => setEditingTkId(null)}
                      >
                        Batal
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        isDisabled={busyId === tk.id}
                        onPress={() => void handleSaveEditedPlan(tk, "draft")}
                      >
                        {busyId === tk.id && busyAction === "edit-draft" && (
                          <Loader className="size-3.5 animate-spin" />
                        )}
                        Simpan Draft
                      </Button>
                      <Button
                        size="sm"
                        isDisabled={busyId === tk.id}
                        onPress={() => void handleSaveEditedPlan(tk, "diajukan")}
                      >
                        {busyId === tk.id && busyAction === "edit-diajukan" ? (
                          <Loader className="size-3.5 animate-spin" />
                        ) : (
                          <Send size={14} />
                        )}
                        Ajukan Ulang ke Auditor
                      </Button>
                    </div>
                  </div>
                ) : (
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
                )}

                {tk.catatanPersetujuan && (
                  <p
                    className={`mt-3 rounded-sm border px-3 py-2 text-xs ${
                      tk.status === "ditolak"
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span className="font-semibold">Catatan Auditor: </span>
                    {tk.catatanPersetujuan}
                  </p>
                )}

                {tk.status === "diajukan" && (
                  <p className="mt-3 rounded-sm border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Rencana telah diajukan dan sedang menunggu persetujuan
                    Auditor di menu Verifikasi.
                  </p>
                )}

                {tk.status === "selesai" && !isVerifiedEffective && (
                  <p className="mt-3 rounded-sm border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    Bukti perbaikan telah diajukan dan sedang menunggu verifikasi
                    akhir dari Auditor.
                  </p>
                )}

                {tk.status === "selesai" && isVerifiedEffective && (
                  <p className="mt-3 rounded-sm border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    Tindakan korektif dinyatakan efektif dan temuan telah ditutup
                    oleh Auditor.
                  </p>
                )}

                {(tk.status === "draft" || tk.status === "ditolak") &&
                  !isEditing && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <p className="text-xs text-slate-500">
                        {tk.status === "ditolak"
                          ? "Silakan perbaiki isi rencana sesuai catatan auditor lalu ajukan ulang."
                          : "Anda dapat melengkapi draft ini sebelum mengajukan ke auditor."}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          isDisabled={busyId === tk.id}
                          onPress={() => startEditPlan(tk)}
                        >
                          <PencilLine size={14} />
                          Edit Rencana
                        </Button>
                        <Button
                          size="sm"
                          isDisabled={busyId === tk.id}
                          onPress={() => void handleQuickResubmit(tk)}
                        >
                          {busyId === tk.id && busyAction === "resubmit" ? (
                            <Loader className="size-3.5 animate-spin" />
                          ) : (
                            <Send size={14} />
                          )}
                          {tk.status === "ditolak"
                            ? "Ajukan Ulang ke Auditor"
                            : "Ajukan ke Auditor"}
                        </Button>
                      </div>
                    </div>
                  )}

                {(tk.status === "disetujui" || tk.status === "dikerjakan") && (
                  <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                    {latestVer?.hasil === "belum_efektif" && (
                      <p className="rounded-sm border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                        Verifikasi sebelumnya belum efektif. Lengkapi bukti
                        perbaikan tambahan dan perbarui catatan pelaksanaan,
                        lalu ajukan verifikasi kembali.
                      </p>
                    )}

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
                                aria-label="Hapus bukti"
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
                          {busyId === tk.id && busyAction === "add-bukti" && (
                            <Loader className="size-3.5 animate-spin" />
                          )}
                          Tambah Bukti
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="flex-1">
                        <Label>Catatan Pelaksanaan</Label>
                        <Input
                          className="mt-1"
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
                      <div className="flex flex-wrap gap-2">
                        {tk.status === "disetujui" && (
                          <Button
                            size="sm"
                            variant="outline"
                            isDisabled={busyId === tk.id}
                            onPress={() =>
                              void handleExecution(tk, "dikerjakan")
                            }
                          >
                            {busyId === tk.id &&
                            busyAction === "exec-dikerjakan" ? (
                              <Loader className="size-3.5 animate-spin" />
                            ) : (
                              <Clock3 size={14} />
                            )}
                            Mulai Kerjakan
                          </Button>
                        )}
                        <Button
                          size="sm"
                          isDisabled={busyId === tk.id}
                          onPress={() => void handleExecution(tk, "selesai")}
                        >
                          {busyId === tk.id &&
                          busyAction === "exec-selesai" ? (
                            <Loader className="size-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 size={14} />
                          )}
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
