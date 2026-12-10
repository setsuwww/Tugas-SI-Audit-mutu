"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ClipboardCheck,
  Search,
  FileText,
  ExternalLink,
  Plus,
  Send,
  Save,
  AlertCircle,
  CheckCircle2,
  Clock3,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  completeAuditAction,
  createTemuanAction,
  saveAuditItemAction,
} from "@/app/dashboard/auditor/action";

type HasilItem =
  | "belum_dinilai"
  | "sesuai"
  | "tidak_sesuai"
  | "observasi"
  | "tidak_berlaku";

type KategoriTemuan = "mayor" | "minor" | "observasi";

type BuktiItem = {
  id: string;
  namaFile: string;
  url: string;
  tipe: string;
  keterangan: string | null;
  createdAt: Date | string;
};

type AuditItemData = {
  id: string;
  auditId: string;
  instrumenId: string;
  hasil: HasilItem;
  catatan: string | null;
  kodeInstrumen: string;
  kategoriInstrumen: string;
  pertanyaan: string;
  panduanBukti: string | null;
  bobot: number;
  wajibBukti: boolean;
  urutan: number;
  bukti: BuktiItem[];
};

type TemuanData = {
  id: string;
  auditId: string;
  auditItemId: string | null;
  kode: string;
  kategori: KategoriTemuan;
  deskripsi: string;
  akibat: string | null;
  rekomendasi: string | null;
  status:
    | "terbuka"
    | "menunggu_tindakan"
    | "dalam_perbaikan"
    | "menunggu_verifikasi"
    | "ditutup";
  tenggat: string | null;
  createdAt: Date | string;
};

type AuditData = {
  id: string;
  status:
    | "dijadwalkan"
    | "berjalan"
    | "menunggu_review"
    | "selesai"
    | "dibatalkan";
  tanggalAudit: string | null;
  skor: number | null;
  kesimpulan: string | null;
  periodeAuditId: string;
  namaPeriodeAudit: string;
  batasTindakanKorektifHari: number;
  kelasId: string;
  namaKelas: string;
  jadwal: string | null;
  dosenId: string;
  dosenNama: string;
  kodeMataKuliah: string;
  namaMataKuliah: string;
  tahunAkademik: string;
  semesterAkademik: string;
  items: AuditItemData[];
  temuan: TemuanData[];
};

type Props = {
  audits: AuditData[];
  currentAuditorId: string;
};

const hasilOptions: {
  value: Exclude<HasilItem, "belum_dinilai">;
  label: string;
  description: string;
}[] = [
  {
    value: "sesuai",
    label: "Sesuai",
    description: "Memenuhi standar",
  },
  {
    value: "tidak_sesuai",
    label: "Tidak sesuai",
    description: "Tidak memenuhi standar",
  },
  {
    value: "observasi",
    label: "Observasi",
    description: "Perlu perhatian",
  },
  {
    value: "tidak_berlaku",
    label: "Tidak berlaku",
    description: "Tidak relevan untuk kelas ini",
  },
];

const kategoriOptions: {
  value: KategoriTemuan;
  label: string;
}[] = [
  { value: "mayor", label: "Mayor" },
  { value: "minor", label: "Minor" },
  { value: "observasi", label: "Observasi" },
];

const statusAuditLabel: Record<AuditData["status"], string> = {
  dijadwalkan: "Dijadwalkan",
  berjalan: "Sedang berjalan",
  menunggu_review: "Menunggu review",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

const statusTemuanLabel: Record<TemuanData["status"], string> = {
  terbuka: "Terbuka",
  menunggu_tindakan: "Menunggu tindakan",
  dalam_perbaikan: "Dalam perbaikan",
  menunggu_verifikasi: "Menunggu verifikasi",
  ditutup: "Ditutup",
};

function formatDate(value: Date | string | null) {
  if (!value) return "Belum ditentukan";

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

function getHasilLabel(hasil: HasilItem) {
  return (
    hasilOptions.find((item) => item.value === hasil)?.label ??
    "Belum dinilai"
  );
}

function getStatusClass(status: string) {
  switch (status) {
    case "selesai":
    case "ditutup":
    case "sesuai":
      return "bg-emerald-50 text-emerald-700";

    case "berjalan":
    case "menunggu_review":
    case "menunggu_verifikasi":
    case "observasi":
      return "bg-amber-50 text-amber-700";

    case "dibatalkan":
    case "tidak_sesuai":
    case "mayor":
      return "bg-red-50 text-red-700";

    default:
      return "bg-muted text-muted-foreground";
  }
}

function getProgress(audit: AuditData) {
  const total = audit.items.length;

  if (total === 0) {
    return {
      total,
      completed: 0,
      percentage: 0,
    };
  }

  const completed = audit.items.filter(
    (item) => item.hasil !== "belum_dinilai",
  ).length;

  return {
    total,
    completed,
    percentage: Math.round((completed / total) * 100),
  };
}

function AuditChecklistItem({
  auditId,
  item,
  editable,
}: {
  auditId: string;
  item: AuditItemData;
  editable: boolean;
}) {
  const router = useRouter();
  const [hasil, setHasil] = useState<
    Exclude<HasilItem, "belum_dinilai"> | ""
  >(item.hasil === "belum_dinilai" ? "" : item.hasil);

  const [catatan, setCatatan] = useState(item.catatan ?? "");
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    if (!hasil) {
      toast.error("Pilih hasil pemeriksaan terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const result = await saveAuditItemAction({
        auditId,
        auditItemId: item.id,
        hasil,
        catatan,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  return (
    <article className="border-t px-5 py-5 first:border-t-0">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              {item.kodeInstrumen}
            </span>

            <span className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {item.kategoriInstrumen}
            </span>

            {item.wajibBukti && (
              <span className="rounded-sm bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                Wajib bukti
              </span>
            )}
          </div>

          <h4 className="mt-2 text-sm font-medium leading-6">
            {item.pertanyaan}
          </h4>

          {item.panduanBukti && (
            <p className="mt-1 text-sm text-muted-foreground">
              Panduan bukti: {item.panduanBukti}
            </p>
          )}

          <p className="mt-2 text-xs text-muted-foreground">
            Bobot instrumen: {item.bobot}
          </p>
        </div>

        <span
          className={`w-fit rounded-sm px-2.5 py-1 text-xs font-medium ${getStatusClass(
            item.hasil,
          )}`}
        >
          {getHasilLabel(item.hasil)}
        </span>
      </div>

      {item.bukti.length > 0 ? (
        <div className="mt-4 rounded-sm border bg-muted/20 p-3">
          <div className="mb-2 flex items-center gap-2 text-xs font-medium">
            <FileText className="size-4" />
            Bukti pendukung ({item.bukti.length})
          </div>

          <div className="space-y-2">
            {item.bukti.map((file) => (
              <div
                key={file.id}
                className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm">{file.namaFile}</p>
                  {file.keterangan && (
                    <p className="text-xs text-muted-foreground">
                      {file.keterangan}
                    </p>
                  )}
                </div>

                <a
                  href={file.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Buka bukti
                  <ExternalLink className="size-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <AlertCircle className="size-4" />
          Belum ada bukti yang terhubung dengan instrumen ini.
        </div>
      )}

      {editable && (
        <div className="mt-5 space-y-3">
          <div>
            <Label className="text-xs">Hasil pemeriksaan</Label>

            <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {hasilOptions.map((option) => {
                const selected = hasil === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setHasil(option.value)}
                    aria-pressed={selected}
                    className={`rounded-sm border p-3 text-left transition-colors ${
                      selected
                        ? "border-primary bg-primary/5"
                        : "hover:bg-muted/50"
                    }`}
                  >
                    <span className="block text-xs font-medium">
                      {option.label}
                    </span>
                    <span className="mt-1 block text-[11px] text-muted-foreground">
                      {option.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label htmlFor={`note-${item.id}`} className="text-xs">
              Catatan pemeriksaan
            </Label>

            <Input
              id={`note-${item.id}`}
              value={catatan}
              onChange={(event) => setCatatan(event.target.value)}
              placeholder="Catatan atau alasan hasil pemeriksaan..."
              maxLength={2000}
              className="mt-2"
            />
          </div>

          <div className="flex justify-end">
            <Button
              size="sm"
              variant="outline"
              onClick={handleSave}
              isDisabled={isPending}
            >
              <Save className="mr-2 size-4" />
              {isPending ? "Menyimpan..." : "Simpan hasil"}
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}

function FindingForm({ auditId }: { auditId: string }) {
  const router = useRouter();

  const [kategori, setKategori] =
    useState<KategoriTemuan>("minor");

  const [deskripsi, setDeskripsi] = useState("");
  const [akibat, setAkibat] = useState("");
  const [rekomendasi, setRekomendasi] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    startTransition(async () => {
      const result = await createTemuanAction({
        auditId,
        kategori,
        deskripsi,
        akibat,
        rekomendasi,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);

      setDeskripsi("");
      setAkibat("");
      setRekomendasi("");

      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t p-5">
      <div>
        <h4 className="text-sm font-semibold">Catat temuan baru</h4>
        <p className="mt-1 text-xs text-muted-foreground">
          Temuan akan diteruskan kepada dosen penanggung jawab untuk
          ditindaklanjuti.
        </p>
      </div>

      <div>
        <Label className="text-xs">Kategori temuan</Label>

        <div className="mt-2 flex flex-wrap gap-2">
          {kategoriOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setKategori(option.value)}
              aria-pressed={kategori === option.value}
              className={`rounded-sm border px-3 py-2 text-xs font-medium ${
                kategori === option.value
                  ? "border-primary bg-primary/5 text-primary"
                  : "text-muted-foreground hover:bg-muted/50"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`finding-description-${auditId}`}>
          Deskripsi temuan
        </Label>

        <Input
          id={`finding-description-${auditId}`}
          value={deskripsi}
          onChange={(event) => setDeskripsi(event.target.value)}
          placeholder="Jelaskan kondisi atau ketidaksesuaian yang ditemukan..."
          maxLength={3000}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`finding-impact-${auditId}`}>
          Akibat atau dampak
        </Label>

        <Input
          id={`finding-impact-${auditId}`}
          value={akibat}
          onChange={(event) => setAkibat(event.target.value)}
          placeholder="Dampak dari kondisi tersebut (opsional)"
          maxLength={2000}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`finding-recommendation-${auditId}`}>
          Rekomendasi perbaikan
        </Label>

        <Input
          id={`finding-recommendation-${auditId}`}
          value={rekomendasi}
          onChange={(event) => setRekomendasi(event.target.value)}
          placeholder="Saran tindakan perbaikan (opsional)"
          maxLength={2000}
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="sm" isDisabled={isPending}>
          <Plus className="mr-2 size-4" />
          {isPending ? "Menyimpan..." : "Simpan temuan"}
        </Button>
      </div>
    </form>
  );
}

function AuditCard({ item }: { item: AuditData }) {
  const [isPending, startTransition] = useTransition();

  const progress = getProgress(item);
  const editable = ["dijadwalkan", "berjalan"].includes(item.status);

  function handleComplete() {
    if (
      !window.confirm(
        "Kirim hasil audit ini untuk ditinjau? Setelah dikirim, checklist tidak dapat diubah lagi.",
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await completeAuditAction({
        auditId: item.id,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      window.location.reload();
    });
  }

  return (
    <article className="overflow-hidden rounded-sm border bg-card">
      <div className="border-b p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">
                {item.kodeMataKuliah}
              </span>

              <span
                className={`rounded-sm px-2 py-1 text-xs font-medium ${getStatusClass(
                  item.status,
                )}`}
              >
                {statusAuditLabel[item.status]}
              </span>
            </div>

            <h3 className="mt-2 text-lg font-semibold">
              {item.namaMataKuliah}
            </h3>

            <p className="mt-1 text-sm text-muted-foreground">
              Kelas {item.namaKelas} · {item.tahunAkademik} ·{" "}
              {item.semesterAkademik}
            </p>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span>Dosen: {item.dosenNama}</span>
              <span>Jadwal: {item.jadwal || "Belum ditentukan"}</span>
              <span>Audit: {formatDate(item.tanggalAudit)}</span>
            </div>

            <p className="mt-2 text-xs text-muted-foreground">
              Periode audit: {item.namaPeriodeAudit}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-4 lg:justify-end">
            <div>
              <p className="text-xs text-muted-foreground">Skor sementara</p>
              <p className="mt-1 text-xl font-semibold">
                {item.skor === null ? "—" : `${item.skor.toFixed(2)}%`}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Temuan</p>
              <p className="mt-1 text-xl font-semibold">
                {item.temuan.length}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              Progres pemeriksaan
            </span>
            <span className="font-medium">
              {progress.completed}/{progress.total} instrumen
            </span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <h4 className="text-sm font-semibold">Checklist audit</h4>
            <p className="mt-1 text-xs text-muted-foreground">
              Periksa bukti dan berikan hasil untuk setiap instrumen.
            </p>
          </div>

          <ClipboardCheck className="size-5 text-muted-foreground" />
        </div>

        {item.items.length > 0 ? (
          item.items.map((auditItem) => (
            <AuditChecklistItem
              key={auditItem.id}
              auditId={item.id}
              item={auditItem}
              editable={editable}
            />
          ))
        ) : (
          <div className="border-t px-5 py-8 text-center text-sm text-muted-foreground">
            Belum ada instrumen audit pada penugasan ini.
          </div>
        )}
      </div>

      <div className="border-t">
        <div className="flex items-center justify-between px-5 py-4">
          <div>
            <h4 className="text-sm font-semibold">Temuan audit</h4>
            <p className="mt-1 text-xs text-muted-foreground">
              Catatan ketidaksesuaian dan rekomendasi perbaikan.
            </p>
          </div>

          <AlertCircle className="size-5 text-muted-foreground" />
        </div>

        {item.temuan.length > 0 ? (
          <div className="space-y-3 px-5 pb-5">
            {item.temuan.map((finding) => (
              <div
                key={finding.id}
                className="rounded-sm border p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {finding.kode}
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {finding.deskripsi}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`w-fit rounded-sm px-2 py-1 text-xs font-medium ${getStatusClass(
                        finding.kategori,
                      )}`}
                    >
                      {finding.kategori}
                    </span>

                    <span
                      className={`w-fit rounded-sm px-2 py-1 text-xs font-medium ${getStatusClass(
                        finding.status,
                      )}`}
                    >
                      {statusTemuanLabel[finding.status]}
                    </span>
                  </div>
                </div>

                {finding.akibat && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    <strong>Akibat:</strong> {finding.akibat}
                  </p>
                )}

                {finding.rekomendasi && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    <strong>Rekomendasi:</strong> {finding.rekomendasi}
                  </p>
                )}

                <p className="mt-3 text-xs text-muted-foreground">
                  Tenggat tindakan korektif: {formatDate(finding.tenggat)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-5 pb-5 text-sm text-muted-foreground">
            Belum ada temuan yang dicatat untuk audit ini.
          </p>
        )}

        {editable && <FindingForm auditId={item.id} />}
      </div>

      {editable && (
        <div className="flex flex-col gap-3 border-t bg-muted/20 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-muted-foreground">
            Pastikan semua instrumen telah dinilai dan bukti wajib tersedia
            sebelum mengirim audit.
          </div>

          <Button
            onClick={handleComplete}
            isDisabled={isPending || progress.completed !== progress.total}
          >
            <Send className="mr-2 size-4" />
            {isPending ? "Mengirim..." : "Kirim hasil audit"}
          </Button>
        </div>
      )}

      {!editable && (
        <div className="flex items-center gap-2 border-t bg-muted/20 px-5 py-4 text-xs text-muted-foreground">
          <CheckCircle2 className="size-4" />
          Audit ini sudah dikirim atau tidak lagi dapat diedit.
        </div>
      )}
    </article>
  );
}

export function AuditManagement({
  audits,
}: Props) {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("semua");

  const filteredAudits = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return audits.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.namaMataKuliah.toLowerCase().includes(keyword) ||
        item.kodeMataKuliah.toLowerCase().includes(keyword) ||
        item.namaKelas.toLowerCase().includes(keyword) ||
        item.dosenNama.toLowerCase().includes(keyword);

      const matchesStatus =
        filterStatus === "semua" ||
        item.status === filterStatus;

      return matchesSearch && matchesStatus;
    });
  }, [audits, search, filterStatus]);

  const activeCount = audits.filter((item) =>
    ["dijadwalkan", "berjalan"].includes(item.status),
  ).length;

  const waitingCount = audits.filter(
    (item) => item.status === "menunggu_review",
  ).length;

  const completedCount = audits.filter(
    (item) => item.status === "selesai",
  ).length;

  const openFindingCount = audits.reduce(
    (total, item) =>
      total +
      item.temuan.filter((finding) => finding.status !== "ditutup").length,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Pelaksanaan Audit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola pemeriksaan kelas, checklist instrumen, dan temuan audit
            yang ditugaskan kepada Anda.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Total penugasan
            </p>
            <ClipboardCheck className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{audits.length}</p>
        </div>

        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Perlu dikerjakan
            </p>
            <Clock3 className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{activeCount}</p>
        </div>

        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Menunggu review
            </p>
            <FileText className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold">{waitingCount}</p>
        </div>

        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Temuan belum ditutup
            </p>
            <AlertCircle className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {openFindingCount}
          </p>
        </div>
      </div>

      <div className="rounded-sm border bg-card">
        <div className="flex flex-col gap-4 border-b p-5">
          <div>
            <h2 className="font-semibold">Daftar penugasan audit</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {filteredAudits.length} dari {audits.length} penugasan
              ditampilkan.
            </p>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-sm">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari mata kuliah, kelas, atau dosen..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { value: "semua", label: "Semua" },
                { value: "dijadwalkan", label: "Dijadwalkan" },
                { value: "berjalan", label: "Berjalan" },
                { value: "menunggu_review", label: "Menunggu review" },
                { value: "selesai", label: "Selesai" },
                { value: "dibatalkan", label: "Dibatalkan" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFilterStatus(option.value)}
                  aria-pressed={filterStatus === option.value}
                  className={`rounded-sm border px-3 py-2 text-xs font-medium ${
                    filterStatus === option.value
                      ? "border-primary bg-primary/5 text-primary"
                      : "text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {filteredAudits.length > 0 ? (
            filteredAudits.map((item) => (
              <AuditCard key={item.id} item={item} />
            ))
          ) : (
            <div className="py-16 text-center">
              <ClipboardCheck className="mx-auto size-8 text-muted-foreground" />

              <h3 className="mt-3 text-sm font-semibold">
                {audits.length === 0
                  ? "Belum ada penugasan audit"
                  : "Penugasan tidak ditemukan"}
              </h3>

              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                {audits.length === 0
                  ? "Penugasan audit akan muncul di sini setelah admin membuat periode audit dan menetapkan auditor."
                  : "Coba ubah kata kunci pencarian atau filter status."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
