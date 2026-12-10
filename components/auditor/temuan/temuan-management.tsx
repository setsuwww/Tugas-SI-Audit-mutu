"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  ClipboardList,
  Clock3,
  FileText,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  createTemuanAction,
  updateTemuanAction,
} from "@/app/dashboard/auditor/temuan/action";

type TemuanStatus =
  | "terbuka"
  | "menunggu_tindakan"
  | "dalam_perbaikan"
  | "menunggu_verifikasi"
  | "ditutup";

type KategoriTemuan = "mayor" | "minor" | "observasi";

type VerificationItem = {
  id: string;
  hasil: "efektif" | "belum_efektif";
  catatan: string | null;
  createdAt: Date;
};

type CorrectiveAction = {
  id: string;
  temuanId: string;
  akarMasalah: string;
  koreksi: string | null;
  tindakanPencegahan: string | null;
  penanggungJawabId: string;
  penanggungJawabNama: string;
  batasWaktu: string;
  status:
    | "draft"
    | "diajukan"
    | "disetujui"
    | "dikerjakan"
    | "selesai"
    | "ditolak";
  catatanPersetujuan: string | null;
  diajukanPada: Date | null;
  selesaiPada: Date | null;
  verifikasi: VerificationItem[];
};

type FindingItem = {
  id: string;
  kode: string;
  auditId: string;
  auditItemId: string | null;
  kategori: KategoriTemuan;
  deskripsi: string;
  akibat: string | null;
  rekomendasi: string | null;
  status: TemuanStatus;
  tenggat: string | null;
  ditutupPada: Date | null;
  createdAt: Date;
  namaKelas: string;
  dosenNama: string;
  dosenId: string;
  kodeMataKuliah: string;
  namaMataKuliah: string;
  tahunAkademik: string;
  semesterAkademik: string;
  namaPeriodeAudit: string;
  tindakan: CorrectiveAction[];
};

type AuditOption = {
  id: string;
  label: string;
  dosenNama: string;
  namaPeriodeAudit: string;
  items: {
    id: string;
    label: string;
  }[];
};

type Props = {
  findings: FindingItem[];
  auditOptions: AuditOption[];
};

type FormValues = {
  auditId: string;
  auditItemId: string;
  kategori: KategoriTemuan;
  deskripsi: string;
  akibat: string;
  rekomendasi: string;
};

const emptyForm: FormValues = {
  auditId: "",
  auditItemId: "",
  kategori: "minor",
  deskripsi: "",
  akibat: "",
  rekomendasi: "",
};

const statusOptions: {
  value: TemuanStatus | "semua";
  label: string;
}[] = [
  { value: "semua", label: "Semua status" },
  { value: "terbuka", label: "Terbuka" },
  { value: "menunggu_tindakan", label: "Menunggu tindakan" },
  { value: "dalam_perbaikan", label: "Dalam perbaikan" },
  { value: "menunggu_verifikasi", label: "Menunggu verifikasi" },
  { value: "ditutup", label: "Ditutup" },
];

const statusLabels: Record<TemuanStatus, string> = {
  terbuka: "Terbuka",
  menunggu_tindakan: "Menunggu tindakan",
  dalam_perbaikan: "Dalam perbaikan",
  menunggu_verifikasi: "Menunggu verifikasi",
  ditutup: "Ditutup",
};

const actionStatusLabels: Record<CorrectiveAction["status"], string> = {
  draft: "Draft",
  diajukan: "Diajukan",
  disetujui: "Disetujui",
  dikerjakan: "Dikerjakan",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

function formatDate(value: Date | string | null) {
  if (!value) return "—";

  const date =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00`)
      : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getStatusClass(status: string) {
  switch (status) {
    case "ditutup":
    case "efektif":
    case "selesai":
      return "bg-emerald-50 text-emerald-700";

    case "menunggu_verifikasi":
    case "menunggu_tindakan":
    case "diajukan":
    case "disetujui":
    case "dalam_perbaikan":
    case "dikerjakan":
      return "bg-amber-50 text-amber-700";

    case "mayor":
    case "ditolak":
    case "belum_efektif":
      return "bg-red-50 text-red-700";

    default:
      return "bg-muted text-muted-foreground";
  }
}

function isOverdue(date: string | null, status: TemuanStatus) {
  if (!date || status === "ditutup") return false;

  const deadline = new Date(`${date}T23:59:59`);
  return deadline.getTime() < Date.now();
}

function FindingForm({
  audits,
  initial,
  onCancel,
}: {
  audits: AuditOption[];
  initial?: FindingItem;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState<FormValues>(
    initial
      ? {
          auditId: initial.auditId,
          auditItemId: initial.auditItemId ?? "",
          kategori: initial.kategori,
          deskripsi: initial.deskripsi,
          akibat: initial.akibat ?? "",
          rekomendasi: initial.rekomendasi ?? "",
        }
      : emptyForm,
  );

  const selectedAudit = audits.find(
    (item) => item.id === form.auditId,
  );

  function updateField<K extends keyof FormValues>(
    field: K,
    value: FormValues[K],
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    startTransition(async () => {
      const result = initial
        ? await updateTemuanAction({
            temuanId: initial.id,
            deskripsi: form.deskripsi,
            akibat: form.akibat,
            rekomendasi: form.rekomendasi,
          })
        : await createTemuanAction({
            auditId: form.auditId,
            auditItemId: form.auditItemId || null,
            kategori: form.kategori,
            deskripsi: form.deskripsi,
            akibat: form.akibat,
            rekomendasi: form.rekomendasi,
          });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      onCancel();
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-sm border bg-card p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">
            {initial ? "Ubah informasi temuan" : "Catat temuan baru"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {initial
              ? `Memperbarui informasi ${initial.kode}.`
              : "Masukkan hasil temuan berdasarkan pemeriksaan audit."}
          </p>
        </div>

        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={onCancel}
          aria-label="Tutup formulir"
        >
          <X className="size-4" />
        </Button>
      </div>

      {!initial && (
        <>
          <div className="space-y-2">
            <Label htmlFor="auditId">Penugasan audit</Label>

            <select
              id="auditId"
              required
              value={form.auditId}
              onChange={(event) => {
                updateField("auditId", event.target.value);
                updateField("auditItemId", "");
              }}
              className="h-10 w-full rounded-sm border border-input bg-background px-3 text-sm"
            >
              <option value="">Pilih kelas yang diaudit</option>
              {audits.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>

            {selectedAudit && (
              <p className="text-xs text-muted-foreground">
                Dosen: {selectedAudit.dosenNama} ·{" "}
                {selectedAudit.namaPeriodeAudit}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="auditItemId">
              Instrumen terkait
            </Label>

            <select
              id="auditItemId"
              value={form.auditItemId}
              onChange={(event) =>
                updateField("auditItemId", event.target.value)
              }
              disabled={!selectedAudit}
              className="h-10 w-full rounded-sm border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Tidak dikaitkan dengan instrumen tertentu</option>

              {selectedAudit?.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label>Kategori temuan</Label>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["mayor", "Mayor"],
                  ["minor", "Minor"],
                  ["observasi", "Observasi"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => updateField("kategori", value)}
                  aria-pressed={form.kategori === value}
                  className={`rounded-sm border px-3 py-2 text-xs font-medium ${
                    form.kategori === value
                      ? "border-primary bg-primary/5 text-primary"
                      : "text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label htmlFor="deskripsi">Deskripsi temuan</Label>
        <textarea
          id="deskripsi"
          required
          minLength={10}
          maxLength={3000}
          rows={4}
          value={form.deskripsi}
          onChange={(event) =>
            updateField("deskripsi", event.target.value)
          }
          placeholder="Jelaskan kondisi atau ketidaksesuaian yang ditemukan..."
          className="w-full resize-y rounded-sm border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="akibat">Akibat atau dampak</Label>
        <textarea
          id="akibat"
          rows={2}
          maxLength={2000}
          value={form.akibat}
          onChange={(event) =>
            updateField("akibat", event.target.value)
          }
          placeholder="Dampak dari kondisi tersebut..."
          className="w-full resize-y rounded-sm border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="rekomendasi">Rekomendasi perbaikan</Label>
        <textarea
          id="rekomendasi"
          rows={2}
          maxLength={2000}
          value={form.rekomendasi}
          onChange={(event) =>
            updateField("rekomendasi", event.target.value)
          }
          placeholder="Saran tindakan perbaikan..."
          className="w-full resize-y rounded-sm border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      {!initial && (
        <p className="text-xs text-muted-foreground">
          Kode temuan dan tenggat tindakan korektif akan dibuat otomatis
          berdasarkan periode audit.
        </p>
      )}

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          isDisabled={isPending}
        >
          Batal
        </Button>

        <Button
          type="submit"
          isDisabled={
            isPending ||
            (!initial && (!form.auditId || audits.length === 0))
          }
        >
          {isPending
            ? "Menyimpan..."
            : initial
              ? "Simpan perubahan"
              : "Simpan temuan"}
        </Button>
      </div>
    </form>
  );
}

function FindingCard({
  item,
  onEdit,
}: {
  item: FindingItem;
  onEdit: (item: FindingItem) => void;
}) {
  const overdue = isOverdue(item.tenggat, item.status);

  return (
    <article className="rounded-sm border bg-card">
      <div className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">
                {item.kode}
              </span>

              <span
                className={`rounded-sm px-2 py-1 text-xs font-medium ${getStatusClass(
                  item.kategori,
                )}`}
              >
                {item.kategori.toUpperCase()}
              </span>

              <span
                className={`rounded-sm px-2 py-1 text-xs font-medium ${getStatusClass(
                  item.status,
                )}`}
              >
                {statusLabels[item.status]}
              </span>
            </div>

            <h3 className="mt-3 text-sm font-semibold leading-6">
              {item.deskripsi}
            </h3>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span>
                {item.kodeMataKuliah} · {item.namaMataKuliah}
              </span>
              <span>Kelas {item.namaKelas}</span>
              <span>Dosen: {item.dosenNama}</span>
            </div>

            <p className="mt-2 text-xs text-muted-foreground">
              {item.tahunAkademik} · {item.semesterAkademik} ·{" "}
              {item.namaPeriodeAudit}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {item.status !== "ditutup" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onEdit(item)}
              >
                <Pencil className="mr-2 size-3.5" />
                Ubah
              </Button>
            )}
          </div>
        </div>

        {(item.akibat || item.rekomendasi) && (
          <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2">
            {item.akibat && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Akibat atau dampak
                </p>
                <p className="mt-1 text-sm">{item.akibat}</p>
              </div>
            )}

            {item.rekomendasi && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Rekomendasi
                </p>
                <p className="mt-1 text-sm">{item.rekomendasi}</p>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t pt-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Clock3 className="size-3.5" />
            Tenggat: {formatDate(item.tenggat)}
          </span>

          {overdue && (
            <span className="inline-flex items-center gap-1.5 font-medium text-red-600">
              <AlertCircle className="size-3.5" />
              Melewati tenggat
            </span>
          )}

          {item.ditutupPada && (
            <span className="text-emerald-700">
              Ditutup pada {formatDate(item.ditutupPada)}
            </span>
          )}
        </div>
      </div>

      <div className="border-t bg-muted/20 p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-medium">
              Tindakan korektif
            </h4>
            <p className="mt-1 text-xs text-muted-foreground">
              Riwayat tindak lanjut dari dosen penanggung jawab.
            </p>
          </div>

          <FileText className="size-4 text-muted-foreground" />
        </div>

        {item.tindakan.length > 0 ? (
          <div className="space-y-3">
            {item.tindakan.map((action) => (
              <div
                key={action.id}
                className="rounded-sm border bg-card p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-sm font-medium">
                      {action.akarMasalah}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Penanggung jawab: {action.penanggungJawabNama}
                    </p>
                  </div>

                  <span
                    className={`w-fit rounded-sm px-2 py-1 text-xs font-medium ${getStatusClass(
                      action.status,
                    )}`}
                  >
                    {actionStatusLabels[action.status]}
                  </span>
                </div>

                {action.koreksi && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    <strong>Koreksi:</strong> {action.koreksi}
                  </p>
                )}

                {action.tindakanPencegahan && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    <strong>Pencegahan:</strong>{" "}
                    {action.tindakanPencegahan}
                  </p>
                )}

                <p className="mt-3 text-xs text-muted-foreground">
                  Batas waktu tindakan: {formatDate(action.batasWaktu)}
                </p>

                {action.verifikasi.length > 0 && (
                  <div className="mt-3 border-t pt-3">
                    <p className="mb-2 text-xs font-medium">
                      Riwayat verifikasi
                    </p>

                    <div className="space-y-2">
                      {action.verifikasi.map((verification) => (
                        <div
                          key={verification.id}
                          className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <span
                            className={`w-fit rounded-sm px-2 py-1 text-xs font-medium ${getStatusClass(
                              verification.hasil,
                            )}`}
                          >
                            {verification.hasil === "efektif"
                              ? "Efektif"
                              : "Belum efektif"}
                          </span>

                          <span className="text-xs text-muted-foreground">
                            {formatDate(verification.createdAt)}
                          </span>
                        </div>
                      ))}

                      {action.verifikasi.some(
                        (verification) => verification.catatan,
                      ) && (
                        <p className="text-xs text-muted-foreground">
                          Catatan:{" "}
                          {action.verifikasi.find(
                            (verification) => verification.catatan,
                          )?.catatan}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-sm border border-dashed bg-card px-4 py-5 text-center text-xs text-muted-foreground">
            Belum ada tindakan korektif yang diajukan.
          </p>
        )}
      </div>
    </article>
  );
}

export function TemuanManagement({
  findings,
  auditOptions,
}: Props) {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] =
    useState<TemuanStatus | "semua">("semua");
  const [filterKategori, setFilterKategori] = useState("semua");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FindingItem | null>(null);

  const filteredFindings = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return findings.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.kode.toLowerCase().includes(keyword) ||
        item.deskripsi.toLowerCase().includes(keyword) ||
        item.namaMataKuliah.toLowerCase().includes(keyword) ||
        item.kodeMataKuliah.toLowerCase().includes(keyword) ||
        item.dosenNama.toLowerCase().includes(keyword);

      const matchesStatus =
        filterStatus === "semua" ||
        item.status === filterStatus;

      const matchesKategori =
        filterKategori === "semua" ||
        item.kategori === filterKategori;

      return matchesSearch && matchesStatus && matchesKategori;
    });
  }, [findings, search, filterStatus, filterKategori]);

  const openCount = findings.filter(
    (item) => item.status !== "ditutup",
  ).length;

  const verificationCount = findings.filter(
    (item) => item.status === "menunggu_verifikasi",
  ).length;

  const closedCount = findings.filter(
    (item) => item.status === "ditutup",
  ).length;

  const overdueCount = findings.filter((item) =>
    isOverdue(item.tenggat, item.status),
  ).length;

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: FindingItem) {
    setEditing(item);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Temuan Audit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola temuan, pantau tindakan korektif, dan lihat hasil
            verifikasi dari audit yang Anda tangani.
          </p>
        </div>

        <Button
          onClick={openCreate}
          isDisabled={auditOptions.length === 0}
        >
          <Plus className="mr-2 size-4" />
          Tambah temuan
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Total temuan
            </p>
            <ClipboardList className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {findings.length}
          </p>
        </div>

        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Belum ditutup
            </p>
            <AlertCircle className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{openCount}</p>
        </div>

        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Menunggu verifikasi
            </p>
            <FileText className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {verificationCount}
          </p>
        </div>

        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Melewati tenggat
            </p>
            <Clock3 className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {overdueCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {closedCount} temuan sudah ditutup
          </p>
        </div>
      </div>

      {formOpen && (
        <FindingForm
          audits={auditOptions}
          initial={editing ?? undefined}
          onCancel={closeForm}
        />
      )}

      <section className="overflow-hidden rounded-sm border bg-card">
        <div className="space-y-4 border-b p-5">
          <div>
            <h2 className="font-semibold">Daftar temuan</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {filteredFindings.length} dari {findings.length} temuan
              ditampilkan.
            </p>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari kode, deskripsi, mata kuliah, atau dosen..."
                className="pl-9"
              />
            </div>

            <select
              value={filterKategori}
              onChange={(event) =>
                setFilterKategori(event.target.value)
              }
              className="h-10 rounded-sm border border-input bg-background px-3 text-sm lg:w-44"
            >
              <option value="semua">Semua kategori</option>
              <option value="mayor">Mayor</option>
              <option value="minor">Minor</option>
              <option value="observasi">Observasi</option>
            </select>

            <select
              value={filterStatus}
              onChange={(event) =>
                setFilterStatus(
                  event.target.value as TemuanStatus | "semua",
                )
              }
              className="h-10 rounded-sm border border-input bg-background px-3 text-sm lg:w-52"
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {filteredFindings.length > 0 ? (
            filteredFindings.map((item) => (
              <FindingCard
                key={item.id}
                item={item}
                onEdit={openEdit}
              />
            ))
          ) : (
            <div className="py-16 text-center">
              <ClipboardList className="mx-auto size-8 text-muted-foreground" />

              <h3 className="mt-3 text-sm font-semibold">
                {findings.length === 0
                  ? "Belum ada temuan audit"
                  : "Temuan tidak ditemukan"}
              </h3>

              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                {findings.length === 0
                  ? "Temuan akan muncul setelah auditor mencatat ketidaksesuaian pada penugasan audit."
                  : "Coba ubah kata kunci pencarian atau filter yang digunakan."}
              </p>

              {findings.length === 0 && auditOptions.length > 0 && (
                <Button
                  className="mt-4"
                  variant="outline"
                  onClick={openCreate}
                >
                  <Plus className="mr-2 size-4" />
                  Catat temuan pertama
                </Button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
