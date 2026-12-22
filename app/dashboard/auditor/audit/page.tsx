"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileWarning,
  Link2,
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
  completeAudit,
  createTemuan,
  listAuditItems,
  listAudits,
  listBukti,
  listTemuan,
  saveAuditItemAssessment,
  where,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  HASIL_CHECKLIST_LABELS,
  KATEGORI_TEMUAN_LABELS,
  STATUS_AUDIT_LABELS,
  STATUS_TEMUAN_LABELS,
  TIPE_BUKTI_LABELS,
  type AuditDoc,
  type AuditItemDoc,
  type BuktiDoc,
  type HasilChecklist,
  type KategoriTemuan,
  type TemuanDoc,
} from "@/lib/sipmi-types";

function badgeClass(status: string) {
  if (["selesai", "ditutup", "sesuai"].includes(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["menunggu_review", "menunggu_verifikasi", "observasi"].includes(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (["dibatalkan", "tidak_sesuai", "mayor"].includes(status)) {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export default function AuditorAuditPage() {
  const { user, profile } = useFirebase();
  const [audits, setAudits] = useState<AuditDoc[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [items, setItems] = useState<AuditItemDoc[]>([]);
  const [buktiList, setBuktiList] = useState<BuktiDoc[]>([]);
  const [findings, setFindings] = useState<TemuanDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  const [itemDrafts, setItemDrafts] = useState<
    Record<string, { hasil: HasilChecklist; catatan: string }>
  >({});
  const [savingItemId, setSavingItemId] = useState<string | null>(null);

  const [kesimpulan, setKesimpulan] = useState("");
  const [completing, setCompleting] = useState(false);

  const [temuanForm, setTemuanForm] = useState({
    auditItemId: "",
    kategori: "minor" as KategoriTemuan,
    deskripsi: "",
    akibat: "",
    rekomendasi: "",
    tenggat: "",
  });
  const [creatingTemuan, setCreatingTemuan] = useState(false);

  const selectedAudit = useMemo(
    () => audits.find((a) => a.id === selectedId) ?? null,
    [audits, selectedId],
  );

  const loadAudits = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const scope =
        profile.role === "admin" ? [] : [where("auditorId", "==", user.uid)];
      const list = await listAudits(scope);
      setAudits(list);
      setSelectedId((prev) =>
        prev && list.some((a) => a.id === prev) ? prev : (list[0]?.id ?? ""),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat daftar audit.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  const loadDetail = useCallback(async (auditDoc: AuditDoc) => {
    if (!user || !profile) return;
    setDetailLoading(true);
    try {
      const auditorScope =
        profile.role === "admin" || profile.role === "pimpinan"
          ? []
          : [where("auditorId", "==", user.uid)];
      const [its, bkt, tmn] = await Promise.all([
        listAuditItems([where("auditId", "==", auditDoc.id), ...auditorScope]),
        listBukti([where("kelasId", "==", auditDoc.kelasId)]),
        listTemuan([where("auditId", "==", auditDoc.id), ...auditorScope]),
      ]);
      its.sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0));
      setItems(its);
      setBuktiList(bkt);
      setFindings(tmn);
      setKesimpulan(auditDoc.kesimpulan ?? "");

      const nextDrafts: Record<
        string,
        { hasil: HasilChecklist; catatan: string }
      > = {};
      for (const it of its) {
        nextDrafts[it.id] = {
          hasil: it.hasil === "belum_dinilai" ? "sesuai" : it.hasil,
          catatan: it.catatan ?? "",
        };
      }
      setItemDrafts(nextDrafts);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat detail audit.",
      );
    } finally {
      setDetailLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void loadAudits(); }, 0);
    return () => clearTimeout(t);
  }, [loadAudits]);

  useEffect(() => {
    if (!selectedAudit) return;
    const t = setTimeout(() => { void loadDetail(selectedAudit); }, 0);
    return () => clearTimeout(t);
  }, [selectedAudit, loadDetail]);

  const isLocked =
    selectedAudit?.status === "selesai" ||
    selectedAudit?.status === "dibatalkan";

  async function handleSaveItem(item: AuditItemDoc) {
    if (!user || !profile || !selectedAudit) return;
    const draft = itemDrafts[item.id];
    if (!draft) return;
    setSavingItemId(item.id);
    try {
      const nextSkor = await saveAuditItemAssessment({
        item,
        hasil: draft.hasil,
        catatan: draft.catatan,
        auditorUid: user.uid,
        auditorNama: profile.name,
        allAuditItems: items,
        currentAuditStatus: selectedAudit.status,
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                hasil: draft.hasil,
                catatan: draft.catatan,
                dinilaiOleh: user.uid,
                dinilaiOlehNama: profile.name,
              }
            : it,
        ),
      );
      setAudits((prev) =>
        prev.map((a) =>
          a.id === selectedAudit.id
            ? {
                ...a,
                status: a.status === "dijadwalkan" ? "berjalan" : a.status,
                skor: nextSkor ?? a.skor,
              }
            : a,
        ),
      );
      toast.success(
        nextSkor !== null
          ? `Checklist disimpan. Skor sementara: ${nextSkor}`
          : "Checklist disimpan.",
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan penilaian.",
      );
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleCompleteAudit() {
    if (!selectedAudit) return;
    const unassessed = items.filter((i) => i.hasil === "belum_dinilai").length;
    if (unassessed > 0) {
      toast.error(
        `Masih ada ${unassessed} item checklist yang belum dinilai.`,
      );
      return;
    }
    setCompleting(true);
    try {
      await completeAudit({
        auditId: selectedAudit.id,
        kesimpulan,
        skor: selectedAudit.skor ?? null,
      });
      setAudits((prev) =>
        prev.map((a) =>
          a.id === selectedAudit.id
            ? { ...a, status: "selesai", kesimpulan }
            : a,
        ),
      );
      toast.success("Pemeriksaan audit selesai.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyelesaikan audit.",
      );
    } finally {
      setCompleting(false);
    }
  }

  async function handleCreateTemuan(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !profile || !selectedAudit) return;
    if (temuanForm.deskripsi.trim().length < 10) {
      toast.error("Deskripsi temuan minimal 10 karakter.");
      return;
    }
    setCreatingTemuan(true);
    try {
      const linkedItem = items.find((i) => i.id === temuanForm.auditItemId);
      const defaultTenggat =
        temuanForm.tenggat ||
        new Date(
          Date.now() +
            (selectedAudit.batasTindakanKorektifHari ?? 14) * 86400000,
        )
          .toISOString()
          .slice(0, 10);
      await createTemuan({
        audit: selectedAudit,
        auditItemId: linkedItem?.id,
        kodeInstrumen: linkedItem?.kodeInstrumen,
        kategori: temuanForm.kategori,
        deskripsi: temuanForm.deskripsi,
        akibat: temuanForm.akibat,
        rekomendasi: temuanForm.rekomendasi,
        tenggat: defaultTenggat,
        auditorUid: user.uid,
        auditorNama: profile.name,
      });
      setTemuanForm({
        auditItemId: "",
        kategori: "minor",
        deskripsi: "",
        akibat: "",
        rekomendasi: "",
        tenggat: "",
      });
      toast.success("Temuan audit berhasil dicatat.");
      const auditorScope =
        profile.role === "admin" || profile.role === "pimpinan"
          ? []
          : [where("auditorId", "==", user.uid)];
      const updated = await listTemuan([
        where("auditId", "==", selectedAudit.id),
        ...auditorScope,
      ]);
      setFindings(updated);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal membuat temuan.",
      );
    } finally {
      setCreatingTemuan(false);
    }
  }

  const assessedCount = items.filter((i) => i.hasil !== "belum_dinilai").length;

  return (
    <AuditorPageShell>
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-slate-500">
          Panel Auditor / Pelaksanaan Audit
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Pemeriksaan &amp; Checklist Audit
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Periksa bukti pembelajaran dari dosen, isi penilaian instrumen, dan
          catat temuan ketidaksesuaian.
        </p>
      </section>

      {loading ? (
        <div className="rounded-sm border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat daftar audit…
        </div>
      ) : audits.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <ClipboardCheck className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Belum ada penugasan audit
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Hubungi Administrator untuk mendapatkan penugasan kelas audit.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pilih Kelas Audit ({audits.length})
            </p>
            {audits.map((a) => {
              const active = a.id === selectedId;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className={`w-full rounded-sm border p-3.5 text-left transition-colors ${
                    active
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      active ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {a.kodeMK ?? a.kelasId} · {a.periodeAuditNama}
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {a.namaMK ?? "Mata Kuliah"} — {a.namaKelas ?? "-"}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className={active ? "text-slate-300" : "text-slate-500"}>
                      {STATUS_AUDIT_LABELS[a.status]}
                    </span>
                    <span className="font-semibold">
                      {typeof a.skor === "number" ? `${a.skor}` : "—"}
                    </span>
                  </div>
                </button>
              );
            })}
          </aside>

          {selectedAudit && (
            <div className="space-y-6">
              <div className="rounded-sm border border-slate-200 bg-white p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {selectedAudit.kodeMK ?? selectedAudit.kelasId}
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                          selectedAudit.status,
                        )}`}
                      >
                        {STATUS_AUDIT_LABELS[selectedAudit.status]}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-semibold text-slate-900">
                      {selectedAudit.namaMK ?? "Kelas"} —{" "}
                      {selectedAudit.namaKelas ?? "-"}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Dosen: {selectedAudit.dosenNama ?? "—"} · Periode:{" "}
                      {selectedAudit.periodeAuditNama} · Jadwal:{" "}
                      {formatTanggalId(selectedAudit.tanggalAudit)}
                    </p>
                  </div>
                  <div className="flex gap-5 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Skor</p>
                      <p className="mt-0.5 text-lg font-semibold text-slate-900">
                        {typeof selectedAudit.skor === "number"
                          ? `${selectedAudit.skor}`
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Checklist</p>
                      <p className="mt-0.5 text-lg font-semibold text-slate-900">
                        {assessedCount}/{items.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Temuan</p>
                      <p className="mt-0.5 text-lg font-semibold text-slate-900">
                        {findings.length}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <section className="rounded-sm border border-slate-200 bg-white p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Link2 size={16} />
                  Bukti Pembelajaran &amp; Perbaikan Kelas ({buktiList.length})
                </h3>
                {detailLoading ? (
                  <p className="mt-3 text-xs text-slate-500">Memuat bukti…</p>
                ) : buktiList.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Dosen belum mengunggah tautan bukti pada kelas ini.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100 rounded-sm border border-slate-200">
                    {buktiList.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {b.namaFile}
                          </p>
                          <p className="text-xs text-slate-500">
                            {TIPE_BUKTI_LABELS[b.tipe]} ·{" "}
                            {b.kategoriBukti === "perbaikan"
                              ? "Bukti Perbaikan"
                              : "Bukti Pembelajaran"}{" "}
                            · oleh {b.diunggahOlehNama}
                          </p>
                        </div>
                        <a
                          href={b.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline"
                        >
                          Buka Tautan
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-sm border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Checklist Instrumen
                </h3>
                {detailLoading ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Memuat instrumen…
                  </p>
                ) : items.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Belum ada instrumen pada audit ini.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {items.map((it, idx) => {
                      const draft = itemDrafts[it.id] ?? {
                        hasil: "sesuai" as HasilChecklist,
                        catatan: "",
                      };
                      return (
                        <div
                          key={it.id}
                          className="rounded-sm border border-slate-200 p-4"
                        >
                          <div className="flex flex-col justify-between gap-2 sm:flex-row">
                            <div>
                              <p className="text-xs text-slate-500">
                                {idx + 1}. {it.kodeInstrumen} · Bobot{" "}
                                {it.bobotSnapshot}
                                {it.wajibBukti ? " · Wajib Bukti" : ""}
                              </p>
                              <p className="mt-1 text-sm font-medium text-slate-900">
                                {it.pertanyaanSnapshot}
                              </p>
                              {it.panduanBukti && (
                                <p className="mt-1 text-xs text-slate-500">
                                  Panduan bukti: {it.panduanBukti}
                                </p>
                              )}
                            </div>
                            <span
                              className={`h-fit w-fit rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                                it.hasil,
                              )}`}
                            >
                              {HASIL_CHECKLIST_LABELS[it.hasil]}
                            </span>
                          </div>

                          {!isLocked ? (
                            <div className="mt-3 grid gap-3 md:grid-cols-[180px_1fr_auto]">
                              <Select
                                aria-label="Hasil checklist instrumen"
                                className="w-full"
                                selectedKey={draft.hasil}
                                onSelectionChange={(key) => {
                                  if (key == null) return;
                                  setItemDrafts((prev) => ({
                                    ...prev,
                                    [it.id]: {
                                      ...draft,
                                      hasil: String(key) as HasilChecklist,
                                    },
                                  }));
                                }}
                              >
                                <SelectTrigger
                                  size="sm"
                                  className="rounded-sm border border-slate-200 bg-white px-2.5 text-sm font-normal text-slate-900"
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem id="sesuai">Sesuai</SelectItem>
                                  <SelectItem id="tidak_sesuai">
                                    Tidak Sesuai
                                  </SelectItem>
                                  <SelectItem id="observasi">Observasi</SelectItem>
                                  <SelectItem id="tidak_berlaku">
                                    Tidak Berlaku
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                              <Input
                                value={draft.catatan}
                                onChange={(e) =>
                                  setItemDrafts((prev) => ({
                                    ...prev,
                                    [it.id]: {
                                      ...draft,
                                      catatan: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="Catatan auditor..."
                              />
                              <Button
                                size="sm"
                                isDisabled={savingItemId === it.id}
                                onPress={() => void handleSaveItem(it)}
                              >
                                {savingItemId === it.id ? "…" : "Simpan"}
                              </Button>
                            </div>
                          ) : (
                            it.catatan && (
                              <p className="mt-2 rounded-sm bg-slate-50 px-3 py-2 text-xs text-slate-600">
                                Catatan: {it.catatan}
                              </p>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <Label>Kesimpulan Audit</Label>
                  <textarea
                    rows={2}
                    disabled={isLocked}
                    value={kesimpulan}
                    onChange={(e) => setKesimpulan(e.target.value)}
                    placeholder="Ringkasan hasil audit dan rekomendasi umum..."
                    className="mt-1.5 w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                  {!isLocked && (
                    <div className="mt-3 flex justify-end">
                      <Button
                        isDisabled={completing}
                        onPress={() => void handleCompleteAudit()}
                      >
                        <CheckCircle2 size={15} />
                        {completing ? "Menyelesaikan…" : "Selesaikan Audit"}
                      </Button>
                    </div>
                  )}
                </div>
              </section>

              <section className="rounded-sm border border-slate-200 bg-white p-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FileWarning size={16} />
                  Temuan Audit ({findings.length})
                </h3>
                {findings.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {findings.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-sm border border-slate-200 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-800">
                            {f.kode} · {KATEGORI_TEMUAN_LABELS[f.kategori]}
                          </span>
                          <span
                            className={`rounded-sm border px-2 py-0.5 text-[11px] font-medium ${badgeClass(
                              f.status,
                            )}`}
                          >
                            {STATUS_TEMUAN_LABELS[f.status]}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-slate-700">
                          {f.deskripsi}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Tenggat: {formatTanggalId(f.tenggat)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {!isLocked && (
                  <form
                    onSubmit={handleCreateTemuan}
                    className="mt-4 space-y-3 rounded-sm bg-slate-50 p-4"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Catat Temuan Baru
                    </p>
                    <div className="grid gap-3 md:grid-cols-3">
                      <div>
                        <Label>Instrumen Terkait</Label>
                        <Select
                          aria-label="Instrumen Terkait"
                          className="mt-1 w-full"
                          selectedKey={temuanForm.auditItemId || "__none__"}
                          onSelectionChange={(key) =>
                            setTemuanForm((p) => ({
                              ...p,
                              auditItemId:
                                key == null || String(key) === "__none__"
                                  ? ""
                                  : String(key),
                            }))
                          }
                        >
                          <SelectTrigger
                            size="sm"
                            className="rounded-sm border border-slate-200 bg-white px-2.5 text-sm font-normal text-slate-900"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem id="__none__">Umum / Tanpa item</SelectItem>
                            {items.map((it) => (
                              <SelectItem key={it.id} id={it.id}>
                                {it.kodeInstrumen}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Kategori</Label>
                        <Select
                          aria-label="Kategori temuan"
                          className="mt-1 w-full"
                          selectedKey={temuanForm.kategori}
                          onSelectionChange={(key) => {
                            if (key == null) return;
                            setTemuanForm((p) => ({
                              ...p,
                              kategori: String(key) as KategoriTemuan,
                            }));
                          }}
                        >
                          <SelectTrigger
                            size="sm"
                            className="rounded-sm border border-slate-200 bg-white px-2.5 text-sm font-normal text-slate-900"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem id="mayor">Mayor</SelectItem>
                            <SelectItem id="minor">Minor</SelectItem>
                            <SelectItem id="observasi">Observasi</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Tenggat Perbaikan</Label>
                        <Input
                          type="date"
                          value={temuanForm.tenggat}
                          onChange={(e) =>
                            setTemuanForm((p) => ({
                              ...p,
                              tenggat: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <Label>Deskripsi Temuan</Label>
                      <textarea
                        rows={2}
                        required
                        value={temuanForm.deskripsi}
                        onChange={(e) =>
                          setTemuanForm((p) => ({
                            ...p,
                            deskripsi: e.target.value,
                          }))
                        }
                        placeholder="Jelaskan ketidaksesuaian yang ditemukan..."
                        className="mt-1 w-full rounded-sm border border-slate-200 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <Label>Akibat</Label>
                        <Input
                          value={temuanForm.akibat}
                          onChange={(e) =>
                            setTemuanForm((p) => ({
                              ...p,
                              akibat: e.target.value,
                            }))
                          }
                          placeholder="Dampak dari temuan..."
                        />
                      </div>
                      <div>
                        <Label>Rekomendasi</Label>
                        <Input
                          value={temuanForm.rekomendasi}
                          onChange={(e) =>
                            setTemuanForm((p) => ({
                              ...p,
                              rekomendasi: e.target.value,
                            }))
                          }
                          placeholder="Saran tindakan perbaikan..."
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" isDisabled={creatingTemuan}>
                        {creatingTemuan ? "Menyimpan…" : "Buat Temuan"}
                      </Button>
                    </div>
                  </form>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
    </AuditorPageShell>
  );
}
