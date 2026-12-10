"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ClipboardCheck,
  CheckCircle2,
  Clock3,
  Search,
  ShieldCheck,
} from "lucide-react";

import { verifyTindakanAction } from "@/app/dashboard/auditor/verifikasi/action";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type VerificationHistory = {
  id: string;
  hasil: string;
  catatan: string | null;
  createdAt: string;
  namaVerifikator: string;
};

type VerificationAction = {
  tindakanId: string;
  akarMasalah: string;
  koreksi: string | null;
  tindakanPencegahan: string | null;
  statusTindakan: string;
  batasWaktu: string;
  diajukanPada: string | null;
  selesaiPada: string | null;

  temuanId: string;
  kodeTemuan: string;
  kategori: string;
  deskripsiTemuan: string;
  akibat: string | null;
  rekomendasi: string | null;
  statusTemuan: string;
  tenggat: string | null;

  auditId: string;
  statusAudit: string;
  kelasId: string;
  namaKelas: string;
  dosenId: string;
  namaMataKuliah: string;
  namaDosen: string;
  penanggungJawabId: string;

  verifikasi: VerificationHistory[];
};

type Props = {
  actions: VerificationAction[];
};

const resultLabels: Record<string, string> = {
  efektif: "Efektif",
  belum_efektif: "Belum Efektif",
};

const statusLabels: Record<string, string> = {
  draft: "Draft",
  diajukan: "Diajukan",
  disetujui: "Disetujui",
  dikerjakan: "Dikerjakan",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

function formatDate(value: string | null) {
  if (!value) return "-";

  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? `${value}T12:00:00`
      : value,
  );

  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getCategoryClass(category: string) {
  switch (category) {
    case "mayor":
      return "bg-red-50 text-red-700";
    case "minor":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-blue-50 text-blue-700";
  }
}

function getResultClass(result: string) {
  return result === "efektif"
    ? "bg-green-50 text-green-700"
    : "bg-red-50 text-red-700";
}

function VerificationForm({
  action,
}: {
  action: VerificationAction;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [hasil, setHasil] = useState<
    "efektif" | "belum_efektif"
  >("efektif");

  const [catatan, setCatatan] = useState("");

  const handleSubmit = () => {
    if (
      hasil === "belum_efektif" &&
      catatan.trim().length < 5
    ) {
      toast.error(
        "Catatan wajib diisi minimal 5 karakter jika hasil belum efektif.",
      );
      return;
    }

    const confirmed = window.confirm(
      hasil === "efektif"
        ? `Tutup temuan ${action.kodeTemuan}?`
        : `Kembalikan temuan ${action.kodeTemuan} untuk diperbaiki?`,
    );

    if (!confirmed) return;

    startTransition(async () => {
      const result = await verifyTindakanAction({
        tindakanId: action.tindakanId,
        hasil,
        catatan,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setCatatan("");
      router.refresh();
    });
  };

  return (
    <div className="mt-5 border-t pt-5">
      <div className="mb-4 flex items-center gap-2">
        <ShieldCheck className="size-4 text-muted-foreground" />
        <h4 className="text-sm font-semibold">
          Formulir Verifikasi
        </h4>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`hasil-${action.tindakanId}`}>
            Hasil Verifikasi
          </Label>

          <select
            id={`hasil-${action.tindakanId}`}
            value={hasil}
            onChange={(event) =>
              setHasil(
                event.target.value as
                  | "efektif"
                  | "belum_efektif",
              )
            }
            disabled={isPending}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="efektif">Efektif</option>
            <option value="belum_efektif">
              Belum Efektif
            </option>
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`catatan-${action.tindakanId}`}>
            Catatan Verifikasi
            {hasil === "belum_efektif" && (
              <span className="text-destructive"> *</span>
            )}
          </Label>

          <Input
            id={`catatan-${action.tindakanId}`}
            value={catatan}
            onChange={(event) =>
              setCatatan(event.target.value)
            }
            placeholder={
              hasil === "efektif"
                ? "Catatan tambahan (opsional)"
                : "Jelaskan alasan tindakan belum efektif"
            }
            disabled={isPending}
          />
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <Button
          type="button"
          onPress={handleSubmit}
          isDisabled={isPending}
        >
          <ClipboardCheck className="mr-2 size-4" />
          {isPending ? "Menyimpan..." : "Simpan Verifikasi"}
        </Button>
      </div>
    </div>
  );
}

function VerificationCard({
  action,
}: {
  action: VerificationAction;
}) {
  const canVerify = action.statusTindakan === "selesai";
  const isClosed = action.statusTemuan === "ditutup";

  return (
    <article className="rounded-lg border bg-background p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">
              {action.kodeTemuan}
            </span>

            <span
              className={`rounded px-2 py-1 text-xs font-medium ${getCategoryClass(
                action.kategori,
              )}`}
            >
              {action.kategori.toUpperCase()}
            </span>

            <span className="rounded bg-muted px-2 py-1 text-xs">
              {statusLabels[action.statusTindakan] ??
                action.statusTindakan}
            </span>
          </div>

          <h3 className="mt-2 font-medium">
            {action.namaMataKuliah} - {action.namaKelas}
          </h3>

          <p className="mt-1 text-sm text-muted-foreground">
            Dosen: {action.namaDosen}
          </p>
        </div>

        <div className="text-sm text-muted-foreground sm:text-right">
          <p>Tenggat temuan</p>
          <p className="font-medium text-foreground">
            {formatDate(action.tenggat)}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Deskripsi Temuan
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm">
            {action.deskripsiTemuan}
          </p>
        </div>

        {action.akarMasalah && (
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Akar Masalah
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm">
              {action.akarMasalah}
            </p>
          </div>
        )}

        {action.koreksi && (
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Tindakan Koreksi
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm">
              {action.koreksi}
            </p>
          </div>
        )}

        {action.tindakanPencegahan && (
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Tindakan Pencegahan
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm">
              {action.tindakanPencegahan}
            </p>
          </div>
        )}

        <div className="grid gap-3 rounded-md bg-muted/40 p-3 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">
              Batas Waktu Tindakan
            </p>
            <p className="mt-1 font-medium">
              {formatDate(action.batasWaktu)}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">
              Selesai Pada
            </p>
            <p className="mt-1 font-medium">
              {formatDate(action.selesaiPada)}
            </p>
          </div>
        </div>
      </div>

      {action.verifikasi.length > 0 && (
        <div className="mt-5 border-t pt-4">
          <h4 className="mb-3 text-sm font-semibold">
            Riwayat Verifikasi
          </h4>

          <div className="space-y-3">
            {action.verifikasi.map((item) => (
              <div
                key={item.id}
                className="rounded-md border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded px-2 py-1 text-xs font-medium ${getResultClass(
                      item.hasil,
                    )}`}
                  >
                    {resultLabels[item.hasil] ?? item.hasil}
                  </span>

                  <span className="text-xs text-muted-foreground">
                    {formatDate(item.createdAt)}
                  </span>
                </div>

                {item.catatan && (
                  <p className="mt-2 whitespace-pre-wrap text-sm">
                    {item.catatan}
                  </p>
                )}

                <p className="mt-2 text-xs text-muted-foreground">
                  Diverifikasi oleh {item.namaVerifikator}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {isClosed ? (
        <div className="mt-5 flex items-center gap-2 border-t pt-4 text-sm font-medium text-green-700">
          <CheckCircle2 className="size-4" />
          Temuan telah ditutup.
        </div>
      ) : canVerify ? (
        <VerificationForm action={action} />
      ) : (
        <div className="mt-5 flex items-start gap-2 border-t pt-4 text-sm text-muted-foreground">
          <Clock3 className="mt-0.5 size-4 shrink-0" />
          Menunggu dosen menyelesaikan tindakan korektif sebelum
          dapat diverifikasi.
        </div>
      )}
    </article>
  );
}

export function VerifikasiManagement({ actions }: Props) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("semua");

  const filteredActions = actions.filter((action) => {
    const keyword = search.toLowerCase();

    const matchesSearch =
      action.kodeTemuan.toLowerCase().includes(keyword) ||
      action.deskripsiTemuan.toLowerCase().includes(keyword) ||
      action.namaMataKuliah.toLowerCase().includes(keyword) ||
      action.namaKelas.toLowerCase().includes(keyword) ||
      action.namaDosen.toLowerCase().includes(keyword);

    const matchesFilter =
      filter === "semua" ||
      (filter === "menunggu" &&
        action.statusTindakan !== "selesai" &&
        action.statusTemuan !== "ditutup") ||
      (filter === "siap" &&
        action.statusTindakan === "selesai" &&
        action.statusTemuan !== "ditutup") ||
      (filter === "ditutup" &&
        action.statusTemuan === "ditutup");

    return matchesSearch && matchesFilter;
  });

  const total = actions.length;
  const ready = actions.filter(
    (item) =>
      item.statusTindakan === "selesai" &&
      item.statusTemuan !== "ditutup",
  ).length;
  const closed = actions.filter(
    (item) => item.statusTemuan === "ditutup",
  ).length;
  const waiting = total - ready - closed;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Verifikasi Tindakan Korektif
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Periksa efektivitas tindakan korektif dan tentukan
          apakah temuan dapat ditutup.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            Total Tindakan
          </p>
          <p className="mt-2 text-2xl font-semibold">{total}</p>
        </div>

        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            Siap Diverifikasi
          </p>
          <p className="mt-2 text-2xl font-semibold">{ready}</p>
        </div>

        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            Temuan Ditutup
          </p>
          <p className="mt-2 text-2xl font-semibold">{closed}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari kode temuan, mata kuliah, atau dosen..."
            className="pl-9"
          />
        </div>

        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-52"
          aria-label="Filter verifikasi"
        >
          <option value="semua">Semua tindakan</option>
          <option value="menunggu">Menunggu tindakan</option>
          <option value="siap">Siap diverifikasi</option>
          <option value="ditutup">Temuan ditutup</option>
        </select>
      </div>

      <div className="space-y-4">
        {filteredActions.length > 0 ? (
          filteredActions.map((action) => (
            <VerificationCard
              key={action.tindakanId}
              action={action}
            />
          ))
        ) : (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <ClipboardCheck className="mx-auto size-8 text-muted-foreground" />
            <h3 className="mt-3 font-medium">
              Tidak ada tindakan korektif
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {search
                ? "Tidak ditemukan data yang sesuai dengan pencarian."
                : "Belum ada tindakan korektif dari audit yang ditugaskan kepada Anda."}
            </p>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        {waiting} tindakan masih menunggu penyelesaian dosen.
      </p>
    </div>
  );
}
