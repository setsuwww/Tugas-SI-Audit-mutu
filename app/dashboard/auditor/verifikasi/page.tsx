"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  ExternalLink,
  Loader,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { AuditorPageShell } from "@/components/auditor/auditor-page-shell";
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
  listBukti,
  listTindakan,
  listVerifikasi,
  reviewTindakanByAuditor,
  verifyTindakanByAuditor,
  where,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  STATUS_TINDAKAN_LABELS,
  type BuktiDoc,
  type HasilVerifikasi,
  type TindakanKorektifDoc,
  type VerifikasiDoc,
} from "@/lib/sipmi-types";

export default function AuditorVerifikasiPage() {
  const { user, profile } = useFirebase();
  const [tindakanList, setTindakanList] = useState<TindakanKorektifDoc[]>([]);
  const [buktiList, setBuktiList] = useState<BuktiDoc[]>([]);
  const [verifikasiList, setVerifikasiList] = useState<VerifikasiDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [verifyForms, setVerifyForms] = useState<
    Record<string, { hasil: HasilVerifikasi; catatan: string }>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const scope =
        profile.role === "admin" ? [] : [where("auditorId", "==", user.uid)];
      const verScope =
        profile.role === "admin"
          ? []
          : [where("verifikatorId", "==", user.uid)];
      const [tk, bkt, ver] = await Promise.all([
        listTindakan(scope),
        listBukti([where("kategoriBukti", "==", "perbaikan")]),
        listVerifikasi(verScope),
      ]);
      setTindakanList(tk);
      setBuktiList(bkt);
      setVerifikasiList(ver);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal memuat data verifikasi tindakan korektif.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleReview(
    tk: TindakanKorektifDoc,
    keputusan: "disetujui" | "ditolak",
  ) {
    if (!profile) return;
    const catatan = (reviewNotes[tk.id] ?? "").trim();
    if (catatan.length < 3) {
      toast.error("Isi catatan persetujuan/penolakan minimal 3 karakter.");
      return;
    }
    setBusyId(tk.id);
    setBusyAction(`review-${keputusan}`);
    try {
      await reviewTindakanByAuditor({
        tindakan: tk,
        auditorNama: profile.name,
        keputusan,
        catatanPersetujuan: catatan,
      });
      toast.success(
        keputusan === "disetujui"
          ? "Rencana tindakan disetujui."
          : "Rencana tindakan ditolak untuk revisi.",
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memproses review rencana.",
      );
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  }

  async function handleVerify(tk: TindakanKorektifDoc) {
    if (!user || !profile) return;
    const form = verifyForms[tk.id] ?? { hasil: "efektif", catatan: "" };
    if (form.catatan.trim().length < 5) {
      toast.error("Catatan verifikasi minimal 5 karakter.");
      return;
    }
    setBusyId(tk.id);
    setBusyAction("verify");
    try {
      await verifyTindakanByAuditor({
        tindakan: tk,
        verifikatorUid: user.uid,
        verifikatorNama: profile.name,
        hasil: form.hasil,
        catatan: form.catatan,
      });
      toast.success(
        form.hasil === "efektif"
          ? "Verifikasi efektif — temuan ditutup."
          : "Ditandai belum efektif — dikembalikan ke dosen.",
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan verifikasi.",
      );
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  }

  const actionable = tindakanList.filter((tk) => {
    if (tk.status === "diajukan") return true;
    if (tk.status === "selesai") {
      return !verifikasiList.some(
        (v) => v.tindakanId === tk.id && v.hasil === "efektif",
      );
    }
    return false;
  });

  return (
    <AuditorPageShell>
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-slate-500">
          Panel Auditor / Verifikasi Tindakan Korektif
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Review &amp; Verifikasi Perbaikan
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Setujui rencana tindakan korektif dosen dan verifikasi efektivitas
          bukti perbaikan untuk menutup temuan.
        </p>
      </section>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-8 text-sm text-slate-500">
          <Loader className="size-4 animate-spin text-slate-600" />
          Memuat tindakan korektif…
        </div>
      ) : actionable.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <ShieldCheck className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Tidak ada tindakan yang menunggu review atau verifikasi
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {actionable.map((tk) => {
            const bukti = buktiList.filter(
              (b) =>
                b.tindakanId === tk.id ||
                (!b.tindakanId && b.kelasId === tk.kelasId),
            );
            const isSelf = user?.uid === tk.penanggungJawabId;
            const vForm = verifyForms[tk.id] ?? {
              hasil: "efektif" as HasilVerifikasi,
              catatan: "",
            };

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
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      Penanggung jawab: {tk.penanggungJawabNama ?? "Dosen"}
                    </p>
                    <p className="text-xs text-slate-500">
                      Target selesai: {formatTanggalId(tk.batasWaktu)}
                    </p>
                  </div>
                  <span className="rounded-sm border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                    {STATUS_TINDAKAN_LABELS[tk.status]}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
                  <div className="rounded-sm bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-500">
                      Akar Masalah
                    </p>
                    <p className="mt-1 text-slate-800">{tk.akarMasalah}</p>
                  </div>
                  <div className="rounded-sm bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-500">
                      Tindakan Koreksi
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

                {tk.catatanPelaksanaan && (
                  <p className="mt-3 text-xs text-slate-600">
                    <span className="font-semibold">Catatan pelaksanaan:</span>{" "}
                    {tk.catatanPelaksanaan}
                  </p>
                )}

                {bukti.length > 0 && (
                  <div className="mt-3 rounded-sm border border-slate-200 p-3">
                    <p className="text-xs font-semibold text-slate-700">
                      Bukti Perbaikan Terkait ({bukti.length})
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {bukti.map((b) => (
                        <a
                          key={b.id}
                          href={b.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:underline"
                        >
                          {b.namaFile}
                          <ExternalLink size={12} />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {tk.status === "diajukan" && !isSelf && (
                  <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <Label>Catatan Review Rencana</Label>
                      <Input
                        value={reviewNotes[tk.id] ?? ""}
                        onChange={(e) =>
                          setReviewNotes((p) => ({
                            ...p,
                            [tk.id]: e.target.value,
                          }))
                        }
                        placeholder="Catatan persetujuan atau alasan revisi..."
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        isDisabled={busyId === tk.id}
                        onPress={() => void handleReview(tk, "ditolak")}
                      >
                        {busyId === tk.id &&
                        busyAction === "review-ditolak" ? (
                          <Loader className="size-3.5 animate-spin" />
                        ) : (
                          <XCircle size={14} />
                        )}
                        Tolak
                      </Button>
                      <Button
                        size="sm"
                        isDisabled={busyId === tk.id}
                        onPress={() => void handleReview(tk, "disetujui")}
                      >
                        {busyId === tk.id &&
                        busyAction === "review-disetujui" ? (
                          <Loader className="size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 size={14} />
                        )}
                        Setujui Rencana
                      </Button>
                    </div>
                  </div>
                )}

                {tk.status === "selesai" && !isSelf && (
                  <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-[180px_1fr_auto] md:items-end">
                    <div>
                      <Label>Hasil Verifikasi</Label>
                      <Select
                        aria-label="Hasil Verifikasi"
                        className="mt-1 w-full"
                        selectedKey={vForm.hasil}
                        onSelectionChange={(key) => {
                          if (key == null) return;
                          setVerifyForms((p) => ({
                            ...p,
                            [tk.id]: {
                              ...vForm,
                              hasil: String(key) as HasilVerifikasi,
                            },
                          }));
                        }}
                      >
                        <SelectTrigger
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem id="efektif">
                            Efektif (Tutup Temuan)
                          </SelectItem>
                          <SelectItem id="belum_efektif">
                            Belum Efektif (Perbaiki Ulang)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Catatan Verifikasi</Label>
                      <Input
                        value={vForm.catatan}
                        onChange={(e) =>
                          setVerifyForms((p) => ({
                            ...p,
                            [tk.id]: { ...vForm, catatan: e.target.value },
                          }))
                        }
                        placeholder="Jelaskan hasil pemeriksaan bukti perbaikan..."
                      />
                    </div>
                    <Button
                      size="sm"
                      isDisabled={busyId === tk.id}
                      onPress={() => void handleVerify(tk)}
                    >
                      {busyId === tk.id && busyAction === "verify" && (
                        <Loader className="size-3.5 animate-spin" />
                      )}
                      {busyId === tk.id && busyAction === "verify"
                        ? "Menyimpan…"
                        : "Simpan Verifikasi"}
                    </Button>
                  </div>
                )}

                {isSelf && (
                  <p className="mt-3 text-xs font-medium text-amber-700">
                    Anda tidak dapat memverifikasi tindakan korektif milik
                    sendiri.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {verifikasiList.length > 0 && (
        <section className="rounded-sm border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Riwayat Verifikasi Anda ({verifikasiList.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {verifikasiList.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-800">
                    Tindakan: {v.tindakanId}
                  </p>
                  <p className="text-xs text-slate-500">{v.catatan}</p>
                </div>
                <span
                  className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${
                    v.hasil === "efektif"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {v.hasil === "efektif" ? "Efektif" : "Belum Efektif"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
    </AuditorPageShell>
  );
}
