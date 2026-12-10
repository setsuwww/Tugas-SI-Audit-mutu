
"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  ClipboardCheck,
  Clock3,
  FileCheck2,
  Plus,
  Search,
} from "lucide-react";

import { createAuditAction } from "@/app/dashboard/admin/audit/action";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Period = {
  id: string;
  nama: string;
  status: "draft" | "berjalan" | "selesai" | "ditutup";
  periodeAkademikId: string;
  tahun: string;
  semester: "ganjil" | "genap";
};

type ClassOption = {
  id: string;
  namaKelas: string;
  mataKuliahId: string;
  periodeAkademikId: string;
  kodeMK: string;
  namaMK: string;
  sks: number;
  dosenId: string;
  namaDosen: string;
};

type AuditorOption = {
  id: string;
  name: string;
  nidnNim: string | null;
};

type AuditItem = {
  id: string;
  periodeAuditId: string;
  kelasId: string;
  auditorId: string;
  tanggalAudit: string | null;
  status:
    | "dijadwalkan"
    | "berjalan"
    | "menunggu_review"
    | "selesai"
    | "dibatalkan";
  skor: number | null;
  periodeNama: string;
  tahun: string;
  semester: "ganjil" | "genap";
  namaKelas: string;
  kodeMK: string;
  namaMK: string;
  namaDosen: string;
  namaAuditor: string;
};

type Props = {
  periods: Period[];
  classes: ClassOption[];
  auditors: AuditorOption[];
  audits: AuditItem[];
};

const statusOptions = [
  { id: "all", label: "Semua status" },
  { id: "dijadwalkan", label: "Dijadwalkan" },
  { id: "berjalan", label: "Sedang berjalan" },
  { id: "menunggu_review", label: "Menunggu review" },
  { id: "selesai", label: "Selesai" },
  { id: "dibatalkan", label: "Dibatalkan" },
];

const statusLabels: Record<AuditItem["status"], string> = {
  dijadwalkan: "Dijadwalkan",
  berjalan: "Berjalan",
  menunggu_review: "Menunggu review",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

function StatusBadge({ status }: { status: AuditItem["status"] }) {
  const styles: Record<AuditItem["status"], string> = {
    dijadwalkan: "bg-slate-100 text-slate-700",
    berjalan: "bg-blue-50 text-blue-700",
    menunggu_review: "bg-amber-50 text-amber-700",
    selesai: "bg-emerald-50 text-emerald-700",
    dibatalkan: "bg-rose-50 text-rose-700",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ${styles[status]}`}
    >
      {statusLabels[status]}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

export function AuditManagement({
  periods,
  classes,
  auditors,
  audits,
}: Props) {
  const [search, setSearch] = useState("");
  const [filterPeriod, setFilterPeriod] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    periodeAuditId: "",
    kelasId: "",
    auditorId: "",
    tanggalAudit: "",
  });

  const selectedPeriod = periods.find(
    (period) => period.id === form.periodeAuditId,
  );

  const availablePeriods = useMemo(
    () =>
      periods.filter(
        (period) =>
          period.status === "draft" || period.status === "berjalan",
      ),
    [periods],
  );

  const availableClasses = useMemo(() => {
    if (!selectedPeriod) return [];

    return classes.filter(
      (item) =>
        item.periodeAkademikId === selectedPeriod.periodeAkademikId,
    );
  }, [classes, selectedPeriod]);

  const filteredAudits = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return audits.filter((item) => {
      const matchesSearch =
        !keyword ||
        [
          item.kodeMK,
          item.namaMK,
          item.namaKelas,
          item.namaDosen,
          item.namaAuditor,
          item.periodeNama,
        ].some((value) => value.toLowerCase().includes(keyword));

      const matchesPeriod =
        filterPeriod === "all" || item.periodeAuditId === filterPeriod;

      const matchesStatus =
        filterStatus === "all" || item.status === filterStatus;

      return matchesSearch && matchesPeriod && matchesStatus;
    });
  }, [audits, search, filterPeriod, filterStatus]);

  const summary = useMemo(
    () => ({
      total: audits.length,
      scheduled: audits.filter((item) => item.status === "dijadwalkan").length,
      ongoing: audits.filter((item) => item.status === "berjalan").length,
      completed: audits.filter((item) => item.status === "selesai").length,
    }),
    [audits],
  );

  function updateForm<K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function resetForm() {
    setForm({
      periodeAuditId: "",
      kelasId: "",
      auditorId: "",
      tanggalAudit: "",
    });
  }

  function handleCreate() {
    if (!form.periodeAuditId || !form.kelasId || !form.auditorId) {
      toast.error("Lengkapi periode, kelas, dan auditor.");
      return;
    }

    startTransition(async () => {
      const result = await createAuditAction(form);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setDialogOpen(false);
      resetForm();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Manajemen Audit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola penugasan auditor dan pelaksanaan audit mutu pembelajaran.
          </p>
        </div>

        <Button onPress={() => setDialogOpen(true)}>
          <Plus className="mr-2 size-4" />
          Buat Penugasan
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Audit"
          value={summary.total}
          icon={ClipboardCheck}
        />
        <SummaryCard
          label="Dijadwalkan"
          value={summary.scheduled}
          icon={Clock3}
        />
        <SummaryCard
          label="Sedang Berjalan"
          value={summary.ongoing}
          icon={FileCheck2}
        />
        <SummaryCard
          label="Selesai"
          value={summary.completed}
          icon={ClipboardCheck}
        />
      </div>

      <div className="rounded-lg border bg-background">
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari mata kuliah, kelas, dosen, atau auditor..."
              className="pl-9"
            />
          </div>

          <Select
            selectedKey={filterPeriod}
            onSelectionChange={(key) => {
              if (key !== null) setFilterPeriod(String(key));
            }}
          >
            <SelectTrigger className="w-full lg:w-56">
              <SelectValue>
                {({ selectedText }) => selectedText || "Semua periode"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem id="all" textValue="Semua periode">
                Semua periode
              </SelectItem>

              {periods.map((period) => (
                <SelectItem
                  key={period.id}
                  id={period.id}
                  textValue={period.nama}
                >
                  {period.nama} — {period.status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            selectedKey={filterStatus}
            onSelectionChange={(key) => {
              if (key !== null) setFilterStatus(String(key));
            }}
          >
            <SelectTrigger className="w-full lg:w-48">
              <SelectValue>
                {({ selectedText }) => selectedText || "Semua status"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((item) => (
                <SelectItem
                  key={item.id}
                  id={item.id}
                  textValue={item.label}
                >
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Table>
          <TableHeader>
            <TableHead isRowHeader>Audit</TableHead>
            <TableHead>Periode</TableHead>
            <TableHead>Dosen Pengampu</TableHead>
            <TableHead>Auditor</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Skor</TableHead>
          </TableHeader>

          <TableBody>
            {filteredAudits.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <div className="min-w-48">
                    <p className="font-medium">
                      {item.kodeMK} — {item.namaMK}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Kelas {item.namaKelas}
                      {item.tanggalAudit
                        ? ` · ${new Date(
                            `${item.tanggalAudit}T00:00:00`,
                          ).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}`
                        : ""}
                    </p>
                  </div>
                </TableCell>

                <TableCell>
                  <div className="min-w-36">
                    <p className="text-sm">{item.periodeNama}</p>
                    <p className="mt-1 text-xs capitalize text-muted-foreground">
                      {item.tahun} · {item.semester}
                    </p>
                  </div>
                </TableCell>

                <TableCell className="text-sm">{item.namaDosen}</TableCell>
                <TableCell className="text-sm">{item.namaAuditor}</TableCell>

                <TableCell>
                  <StatusBadge status={item.status} />
                </TableCell>

                <TableCell className="text-sm">
                  {item.skor === null ? "—" : `${item.skor.toFixed(1)}%`}
                </TableCell>
              </TableRow>
            ))}

            {filteredAudits.length === 0 && (
              <TableRow>
                <TableCell className="h-32 text-center text-sm text-muted-foreground">
                  Tidak ada data audit yang cocok.
                </TableCell>
                {Array.from({ length: 5 }, (_, index) => (
                  <TableCell key={index} />
                ))}
              </TableRow>
            )}
          </TableBody>
        </Table>

        <div className="border-t px-4 py-3 text-xs text-muted-foreground">
          Menampilkan {filteredAudits.length} dari {audits.length} penugasan audit.
        </div>
      </div>

      <Dialog
        isOpen={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}
        className="sm:max-w-xl"
      >
        <DialogHeader>
          <DialogTitle>Buat Penugasan Audit</DialogTitle>
          <DialogDescription>
            Pilih periode, kelas yang akan diaudit, dan auditor yang bertugas.
            Checklist instrumen akan dibuat otomatis.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">Periode Audit</label>

            <Select
              selectedKey={form.periodeAuditId || null}
              onSelectionChange={(key) => {
                const periodeAuditId = key === null ? "" : String(key);

                setForm((current) => ({
                  ...current,
                  periodeAuditId,
                  kelasId: "",
                }));
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {({ selectedText }) =>
                    selectedText || "Pilih periode audit"
                  }
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                {availablePeriods.map((period) => (
                  <SelectItem
                    key={period.id}
                    id={period.id}
                    textValue={period.nama}
                  >
                    {period.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {availablePeriods.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Tidak ada periode audit berstatus draft atau berjalan.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Kelas</label>

            <Select
              selectedKey={form.kelasId || null}
              onSelectionChange={(key) =>
                updateForm("kelasId", key === null ? "" : String(key))
              }
              isDisabled={!form.periodeAuditId}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {({ selectedText }) => selectedText || "Pilih kelas"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                {availableClasses.map((item) => {
                  const label = `${item.kodeMK} — ${item.namaMK} (${item.namaKelas})`;

                  return (
                    <SelectItem
                      key={item.id}
                      id={item.id}
                      textValue={label}
                    >
                      <div>
                        <p>{label}</p>
                        <p className="text-xs text-muted-foreground">
                          Dosen: {item.namaDosen}
                        </p>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>

            {form.periodeAuditId && availableClasses.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Tidak ada kelas pada periode akademik ini.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Auditor</label>

            <Select
              selectedKey={form.auditorId || null}
              onSelectionChange={(key) =>
                updateForm("auditorId", key === null ? "" : String(key))
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {({ selectedText }) => selectedText || "Pilih auditor"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                {auditors.map((item) => {
                  const label = `${item.name}${
                    item.nidnNim ? ` — ${item.nidnNim}` : ""
                  }`;

                  return (
                    <SelectItem
                      key={item.id}
                      id={item.id}
                      textValue={label}
                    >
                      {label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label htmlFor="tanggalAudit" className="text-sm font-medium">
              Tanggal Audit
            </label>

            <Input
              id="tanggalAudit"
              type="date"
              value={form.tanggalAudit}
              onChange={(event) =>
                updateForm("tanggalAudit", event.target.value)
              }
            />

            <p className="text-xs text-muted-foreground">
              Boleh dikosongkan jika jadwal belum ditentukan.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onPress={() => setDialogOpen(false)}
            isDisabled={isPending}
          >
            Batal
          </Button>

          <Button onPress={handleCreate} isDisabled={isPending}>
            {isPending ? "Menyimpan..." : "Buat Penugasan"}
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
