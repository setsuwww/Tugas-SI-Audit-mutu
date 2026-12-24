"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  FileWarning,
  Loader,
  PencilLine,
  Plus,
  Send,
} from "lucide-react";

import { useFirebase } from "@/components/firebase/firebase-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createOrSaveTindakan,
  listTemuan,
  listTindakan,
  where,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  KATEGORI_TEMUAN_LABELS,
  STATUS_TEMUAN_LABELS,
  STATUS_TINDAKAN_LABELS,
  type TemuanDoc,
  type TindakanKorektifDoc,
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
  if (["ditutup", "disetujui", "selesai"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["menunggu_verifikasi", "observasi", "diajukan", "dikerjakan"].includes(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (["mayor", "terbuka", "ditolak"].includes(status)) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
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

export default function DosenTemuanPage() {
  const { user, profile } = useFirebase();
  const [temuanList, setTemuanList] = useState<TemuanDoc[]>([]);
  const [tindakanList, setTindakanList] = useState<TindakanKorektifDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTemuanId, setActiveTemuanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState<PlanFormState>(EMPTY_PLAN_FORM);
  const [savingAction, setSavingAction] = useState<"draft" | "diajukan" | null>(
    null,
  );

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const isAdmin = profile.role === "admin";
      const [data, tindakan] = await Promise.all([
        listTemuan(isAdmin ? [] : [where("dosenId", "==", user.uid)]),
        listTindakan(
          isAdmin ? [] : [where("penanggungJawabId", "==", user.uid)],
        ),
      ]);
      setTemuanList(data);
      setTindakanList(tindakan);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat temuan audit.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  function openPlanForm(t: TemuanDoc, existingTk?: TindakanKorektifDoc) {
    setActiveTemuanId(t.id);
    if (existingTk) {
      setPlanForm({
        akarMasalah: existingTk.akarMasalah,
        koreksi: existingTk.koreksi,
        tindakanPencegahan: existingTk.tindakanPencegahan ?? "",
        batasWaktu: existingTk.batasWaktu || t.tenggat || "",
      });
    } else {
      setPlanForm({
        ...EMPTY_PLAN_FORM,
        batasWaktu: t.tenggat ?? "",
      });
    }
  }

  async function handleSavePlan(
    temuan: TemuanDoc,
    existingTk: TindakanKorektifDoc | undefined,
    status: "draft" | "diajukan",
  ) {
    if (!user || !profile) return;
    const validationError = validatePlanForm(planForm);
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setSavingAction(status);
    try {
      await createOrSaveTindakan({
        existing: existingTk,
        temuan,
        dosenUid: user.uid,
        dosenNama: profile.name,
        akarMasalah: planForm.akarMasalah,
        koreksi: planForm.koreksi,
        tindakanPencegahan: planForm.tindakanPencegahan,
        batasWaktu: planForm.batasWaktu,
        status,
      });
      setActiveTemuanId(null);
      setPlanForm(EMPTY_PLAN_FORM);
      toast.success(
        status === "diajukan"
          ? existingTk
            ? "Rencana tindakan korektif diajukan ulang ke auditor."
            : "Rencana tindakan korektif berhasil diajukan ke auditor."
          : "Draft rencana tindakan korektif disimpan.",
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan rencana tindakan korektif.",
      );
    } finally {
      setSavingAction(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Panel Dosen / Temuan Auditor
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Temuan Audit pada Kelas Anda
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Klik Buat Tindakan Korektif langsung pada temuan untuk mengisi
            rencana perbaikan, atau kelola bukti perbaikan di menu Tindakan
            Korektif.
          </p>
        </div>
        <Link
          href="/dashboard/dosen/tindakan-korektif"
          className="inline-flex w-fit items-center gap-1.5 rounded-sm border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Kelola Tindakan Korektif
          <ArrowUpRight size={14} />
        </Link>
      </section>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-8 text-sm text-slate-500">
          <Loader className="size-4 animate-spin text-slate-600" />
          Memuat temuan…
        </div>
      ) : temuanList.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileWarning className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Belum ada temuan audit pada kelas Anda
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">
            Tindakan korektif hanya dapat dibuat setelah Auditor membuat temuan
            dari hasil pemeriksaan checklist audit kelas Anda.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {temuanList.map((t) => {
            const tk = tindakanList.find((item) => item.temuanId === t.id);
            const isClosed = t.status === "ditutup";
            const canCreateOrEdit =
              !isClosed && (!tk || tk.status === "draft" || tk.status === "ditolak");
            const isFormOpen = activeTemuanId === t.id;
            const detailHref = `/dashboard/dosen/tindakan-korektif?temuanId=${encodeURIComponent(t.id)}`;
            const isSavingThis = isFormOpen && savingAction !== null;

            return (
              <article
                key={t.id}
                className="rounded-sm border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {t.kode}
                    </span>
                    <span
                      className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                        t.kategori,
                      )}`}
                    >
                      {KATEGORI_TEMUAN_LABELS[t.kategori]}
                    </span>
                    {tk && (
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                          tk.status,
                        )}`}
                      >
                        Rencana: {STATUS_TINDAKAN_LABELS[tk.status]}
                      </span>
                    )}
                  </div>
                  <span
                    className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                      t.status,
                    )}`}
                  >
                    {STATUS_TEMUAN_LABELS[t.status]}
                  </span>
                </div>
                <p className="mt-2.5 text-sm text-slate-800">{t.deskripsi}</p>
                {(t.akibat || t.rekomendasi) && (
                  <div className="mt-3 grid gap-3 rounded-sm bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-slate-700">Akibat</p>
                      <p className="mt-0.5">{t.akibat || "—"}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">Rekomendasi</p>
                      <p className="mt-0.5">{t.rekomendasi || "—"}</p>
                    </div>
                  </div>
                )}
                {tk?.status === "ditolak" && tk.catatanPersetujuan && (
                  <p className="mt-3 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <span className="font-semibold">Rencana ditolak: </span>
                    {tk.catatanPersetujuan}
                  </p>
                )}

                {isFormOpen && canCreateOrEdit && (
                  <div className="mt-4 space-y-3 rounded-sm border border-slate-300 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">
                        {tk
                          ? "Perbaiki Rencana Tindakan Korektif"
                          : `Buat Tindakan Korektif — ${t.kode}`}
                      </p>
                      <span className="text-[11px] text-slate-500">
                        Wajib diisi sebelum diajukan ke auditor
                      </span>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <Label>Batas Waktu Penyelesaian</Label>
                        <Input
                          type="date"
                          className="mt-1 bg-white"
                          value={planForm.batasWaktu}
                          onChange={(e) =>
                            setPlanForm((p) => ({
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
                        value={planForm.akarMasalah}
                        onChange={(e) =>
                          setPlanForm((p) => ({
                            ...p,
                            akarMasalah: e.target.value,
                          }))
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
                            setPlanForm((p) => ({
                              ...p,
                              koreksi: e.target.value,
                            }))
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

                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        isDisabled={isSavingThis}
                        onPress={() => {
                          setActiveTemuanId(null);
                          setPlanForm(EMPTY_PLAN_FORM);
                        }}
                      >
                        Batal
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        isDisabled={isSavingThis}
                        onPress={() => void handleSavePlan(t, tk, "draft")}
                      >
                        {isSavingThis && savingAction === "draft" && (
                          <Loader className="size-3.5 animate-spin" />
                        )}
                        Simpan Draft
                      </Button>
                      <Button
                        size="sm"
                        isDisabled={isSavingThis}
                        onPress={() => void handleSavePlan(t, tk, "diajukan")}
                      >
                        {isSavingThis && savingAction === "diajukan" ? (
                          <Loader className="size-3.5 animate-spin" />
                        ) : (
                          <Send size={14} />
                        )}
                        {tk?.status === "ditolak"
                          ? "Ajukan Ulang ke Auditor"
                          : "Ajukan ke Auditor"}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Tenggat: {formatTanggalId(t.tenggat)} · Auditor:{" "}
                    {t.dibuatOlehNama ?? "Auditor"}
                  </span>
                  {isClosed ? (
                    <span className="font-medium text-emerald-700">
                      Temuan telah ditutup
                    </span>
                  ) : canCreateOrEdit ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {!isFormOpen && (
                        <Button
                          size="sm"
                          onPress={() => openPlanForm(t, tk)}
                        >
                          {tk ? (
                            <PencilLine size={13} />
                          ) : (
                            <Plus size={13} />
                          )}
                          {tk ? "Perbaiki Rencana" : "Buat Tindakan Korektif"}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Link
                      href={detailHref}
                      className="inline-flex items-center gap-1 rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50"
                    >
                      {tk?.status === "disetujui" || tk?.status === "dikerjakan"
                        ? "Laksanakan & Unggah Bukti"
                        : "Lihat Tindakan Korektif"}
                      <ArrowUpRight size={12} />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
