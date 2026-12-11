"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarDays,
  ClipboardCheck,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";

import {
  createPeriodeAuditAction,
  generateAuditMassalAction,
} from "@/app/dashboard/admin/periode-audit/action";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type AcademicPeriod = {
  id: string;
  tahun: string;
  semester: "ganjil" | "genap";
};

type AuditPeriod = {
  id: string;
  nama: string;
  periodeAkademikId: string;
  tanggalMulai: Date | string;
  tanggalSelesai: Date | string;
  batasTindakanKorektifHari: number;
  status: "draft" | "berjalan" | "selesai" | "ditutup";
  catatan: string | null;
  createdAt: Date | string;
  tahun: string;
  semester: "ganjil" | "genap";
};

type AuditClass = {
  id: string;
  periodeAkademikId: string;
  namaKelas: string;
  mataKuliahKode: string;
  mataKuliahNama: string;
  dosenNama: string;
};

type Auditor = {
  id: string;
  name: string;
  nidnNim?: string | null;
};

type ExistingAudit = {
  periodeAuditId: string;
  kelasId: string;
  auditorId: string;
};

type Props = {
  academicPeriods: AcademicPeriod[];
  auditPeriods: AuditPeriod[];
  classes: AuditClass[];
  auditors: Auditor[];
  existingAudits: ExistingAudit[];
};

type CreateForm = {
  nama: string;
  periodeAkademikId: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  batasTindakanKorektifHari: string;
  catatan: string;
};

const initialForm: CreateForm = {
  nama: "",
  periodeAkademikId: "",
  tanggalMulai: "",
  tanggalSelesai: "",
  batasTindakanKorektifHari: "14",
  catatan: "",
};

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function getStatusLabel(status: AuditPeriod["status"]) {
  const labels: Record<AuditPeriod["status"], string> = {
    draft: "Draft",
    berjalan: "Berjalan",
    selesai: "Selesai",
    ditutup: "Ditutup",
  };

  return labels[status];
}

function getStatusVariant(status: AuditPeriod["status"]) {
  if (status === "berjalan") return "default" as const;
  if (status === "draft") return "secondary" as const;
  if (status === "ditutup") return "destructive" as const;
  return "outline" as const;
}

export function PeriodeAuditManagement({
  academicPeriods,
  auditPeriods,
  classes,
  auditors,
  existingAudits,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateForm>(initialForm);

  const [selectedPeriodId, setSelectedPeriodId] = useState(
    auditPeriods.find(
      (period) => period.status === "draft" || period.status === "berjalan",
    )?.id ??
      auditPeriods[0]?.id ??
      "",
  );

  const [assignments, setAssignments] = useState<Record<string, string>>({});

  const selectedPeriod = auditPeriods.find(
    (period) => period.id === selectedPeriodId,
  );

  const periodClasses = useMemo(() => {
    if (!selectedPeriod) return [];

    return classes.filter(
      (item) => item.periodeAkademikId === selectedPeriod.periodeAkademikId,
    );
  }, [classes, selectedPeriod]);

  const currentAudits = useMemo(
    () =>
      existingAudits.filter((item) => item.periodeAuditId === selectedPeriodId),
    [existingAudits, selectedPeriodId],
  );

  const existingAuditMap = useMemo(
    () => new Map(currentAudits.map((item) => [item.kelasId, item.auditorId])),
    [currentAudits],
  );

  const totalDraft = auditPeriods.filter(
    (item) => item.status === "draft",
  ).length;

  const totalRunning = auditPeriods.filter(
    (item) => item.status === "berjalan",
  ).length;

  const totalAudits = currentAudits.length;

  function updateForm<K extends keyof CreateForm>(
    key: K,
    value: CreateForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleCreatePeriod() {
    if (
      !form.nama.trim() ||
      !form.periodeAkademikId ||
      !form.tanggalMulai ||
      !form.tanggalSelesai
    ) {
      toast.error("Lengkapi seluruh data wajib terlebih dahulu.");
      return;
    }

    if (form.tanggalSelesai < form.tanggalMulai) {
      toast.error("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createPeriodeAuditAction({
          nama: form.nama.trim(),
          periodeAkademikId: form.periodeAkademikId,
          tanggalMulai: form.tanggalMulai,
          tanggalSelesai: form.tanggalSelesai,
          batasTindakanKorektifHari: Number(form.batasTindakanKorektifHari),
          catatan: form.catatan.trim() || undefined,
        });

        if (!result?.success) {
          toast.error(result?.message ?? "Gagal membuat periode audit.");
          return;
        }

        toast.success(result.message ?? "Periode audit berhasil dibuat.");
        setForm(initialForm);
        setIsCreateOpen(false);
        router.refresh();
      } catch {
        toast.error("Terjadi kesalahan saat membuat periode audit.");
      }
    });
  }

  function handleGenerateAudits() {
    console.log("[1] Handler terpanggil");

    if (!selectedPeriod) {
      console.log("[2] Selected period kosong");
      toast.error("Pilih periode audit terlebih dahulu.");
      return;
    }

    console.log("[2] Selected period:", selectedPeriod.id);

    const payload = periodClasses.map((item) => ({
      kelasId: item.id,
      auditorId: assignments[item.id] ?? existingAuditMap.get(item.id) ?? "",
    }));

    console.log("[3] Payload:", payload);

    startTransition(async () => {
      console.log("[4] Masuk startTransition");

      try {
        console.log("[5] Memanggil Server Action");

        const result = await generateAuditMassalAction({
          periodeAuditId: selectedPeriod.id,
          assignments: payload,
        });

        console.log("[6] Result JSON:", JSON.stringify(result));
        console.log("[6] Result type:", typeof result);
        console.log("[6] Result success:", result?.success);
      } catch (error) {
        console.error("[ERROR] Server Action:", error);
      }
    });

    console.log("[7] startTransition selesai dipanggil");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            Periode Audit
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola periode pelaksanaan audit mutu pembelajaran.
          </p>
        </div>

        <DialogTrigger isOpen={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <Button>
            <Plus />
            Buat Periode
          </Button>

          <Dialog>
            <DialogHeader>
              <DialogTitle>Buat Periode Audit</DialogTitle>
              <DialogDescription>
                Tentukan periode akademik dan rentang pelaksanaan audit.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nama-periode">Nama Periode</Label>
                <Input
                  id="nama-periode"
                  placeholder="Contoh: Audit Mutu Ganjil 2026"
                  value={form.nama}
                  onChange={(event) => updateForm("nama", event.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Periode Akademik</Label>
                <Select
                  aria-label="Periode akademik"
                  placeholder="Pilih periode akademik"
                  selectedKey={form.periodeAkademikId || null}
                  onSelectionChange={(key) =>
                    updateForm("periodeAkademikId", key?.toString() ?? "")
                  }
                  className="w-full"
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    {academicPeriods.map((period) => (
                      <SelectItem key={period.id} id={period.id}>
                        {period.tahun} · {period.semester}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="tanggal-mulai">Tanggal Mulai</Label>
                  <Input
                    id="tanggal-mulai"
                    type="date"
                    value={form.tanggalMulai}
                    onChange={(event) =>
                      updateForm("tanggalMulai", event.target.value)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tanggal-selesai">Tanggal Selesai</Label>
                  <Input
                    id="tanggal-selesai"
                    type="date"
                    value={form.tanggalSelesai}
                    min={form.tanggalMulai || undefined}
                    onChange={(event) =>
                      updateForm("tanggalSelesai", event.target.value)
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="batas-tindakan">
                  Batas Tindakan Korektif (Hari)
                </Label>
                <Input
                  id="batas-tindakan"
                  type="number"
                  min={1}
                  max={365}
                  value={form.batasTindakanKorektifHari}
                  onChange={(event) =>
                    updateForm("batasTindakanKorektifHari", event.target.value)
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="catatan">Catatan (Opsional)</Label>
                <textarea
                  id="catatan"
                  rows={3}
                  value={form.catatan}
                  onChange={(event) =>
                    updateForm("catatan", event.target.value)
                  }
                  placeholder="Catatan tambahan untuk periode audit..."
                  className="flex min-h-20 w-full border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onPress={() => setIsCreateOpen(false)}
                isDisabled={isPending}
              >
                Batal
              </Button>
              <Button
                type="button"
                onPress={handleCreatePeriod}
                isDisabled={isPending}
              >
                {isPending ? "Menyimpan..." : "Simpan Periode"}
              </Button>
            </DialogFooter>
          </Dialog>
        </DialogTrigger>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card size="sm">
          <CardContent className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                Total Periode
              </p>
              <p className="text-2xl font-semibold">{auditPeriods.length}</p>
            </div>
            <CalendarDays className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card size="sm">
          <CardContent className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                Draft
              </p>
              <p className="text-2xl font-semibold">{totalDraft}</p>
            </div>
            <ClipboardCheck className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card size="sm">
          <CardContent className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                Berjalan
              </p>
              <p className="text-2xl font-semibold">{totalRunning}</p>
            </div>
            <RefreshCw className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card size="sm">
          <CardContent className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                Audit Periode Terpilih
              </p>
              <p className="text-2xl font-semibold">{totalAudits}</p>
            </div>
            <Users className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daftar Periode Audit</CardTitle>
          <CardDescription>
            Seluruh periode audit yang telah dibuat oleh administrator.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {auditPeriods.length === 0 ? (
            <div className="flex min-h-32 flex-col items-center justify-center gap-2 text-center">
              <CalendarDays className="size-8 text-muted-foreground" />
              <p className="text-sm font-medium">Belum ada periode audit</p>
              <p className="text-sm text-muted-foreground">
                Buat periode audit untuk mulai menyusun penugasan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table
                aria-label="Daftar periode audit"
                className="min-w-[760px]"
              >
                <TableHeader>
                  <TableHead
                    id="nama-periode"
                    isRowHeader
                    className="px-4 py-3"
                  >
                    Nama Periode
                  </TableHead>
                  <TableHead id="periode-akademik" className="px-4 py-3">
                    Periode Akademik
                  </TableHead>
                  <TableHead id="rentang-tanggal" className="px-4 py-3">
                    Rentang Tanggal
                  </TableHead>
                  <TableHead id="batas-korektif" className="px-4 py-3">
                    Batas Korektif
                  </TableHead>
                  <TableHead id="status" className="px-4 py-3">
                    Status
                  </TableHead>
                </TableHeader>

                <TableBody>
                  {auditPeriods.map((period) => (
                    <TableRow key={period.id} id={period.id}>
                      <TableCell className="px-4 py-3 font-medium">
                        {period.nama}
                      </TableCell>

                      <TableCell className="px-4 py-3">
                        <div className="space-y-0.5">
                          <p className="font-medium">{period.tahun}</p>
                          <p className="text-xs capitalize text-muted-foreground">
                            Semester {period.semester}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {formatDate(period.tanggalMulai)} –{" "}
                        {formatDate(period.tanggalSelesai)}
                      </TableCell>

                      <TableCell className="px-4 py-3 whitespace-nowrap">
                        {period.batasTindakanKorektifHari} hari
                      </TableCell>

                      <TableCell className="px-4 py-3">
                        <Badge variant={getStatusVariant(period.status)}>
                          {getStatusLabel(period.status)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Penugasan Audit Massal</CardTitle>
          <CardDescription>
            Pilih periode audit, tentukan auditor untuk setiap kelas, lalu buat
            seluruh penugasan dalam satu proses.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="space-y-2">
              <Label>Periode Audit</Label>
              <Select
                aria-label="Pilih periode audit"
                placeholder="Pilih periode audit"
                selectedKey={selectedPeriodId || null}
                onSelectionChange={(key) =>
                  setSelectedPeriodId(key?.toString() ?? "")
                }
                className="w-full"
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {auditPeriods.map((period) => (
                    <SelectItem key={period.id} id={period.id}>
                      {period.nama} · {getStatusLabel(period.status)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="text-xs text-muted-foreground">
              Status: {selectedPeriod?.status ?? "Tidak ada periode"} |
              Jumlah kelas: {periodClasses.length} |
              Pending: {String(isPending)}
            </div>
            <Button
              onPress={handleGenerateAudits}
              isDisabled={
                isPending ||
                !selectedPeriod ||
                (selectedPeriod.status !== "draft" &&
                  selectedPeriod.status !== "berjalan") ||
                periodClasses.length === 0
              }
            >
              <ClipboardCheck />
              {isPending ? "Memproses..." : "Generate Audit"}
            </Button>
          </div>

          {selectedPeriod && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y py-3 text-sm">
              <div>
                <span className="text-muted-foreground">Periode: </span>
                <span className="font-medium">{selectedPeriod.nama}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Jumlah kelas: </span>
                <span className="font-medium">{periodClasses.length}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Sudah dibuat: </span>
                <span className="font-medium">
                  {currentAudits.length} / {periodClasses.length}
                </span>
              </div>
            </div>
          )}

          {!selectedPeriod ? (
            <div className="flex min-h-28 items-center justify-center text-sm text-muted-foreground">
              Belum ada periode audit yang dapat dipilih.
            </div>
          ) : periodClasses.length === 0 ? (
            <div className="flex min-h-28 items-center justify-center text-sm text-muted-foreground">
              Tidak ada kelas pada periode akademik ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table
                aria-label="Penugasan auditor untuk setiap kelas"
                className="min-w-[900px]"
              >
                <TableHeader>
                  <TableHead id="kelas" isRowHeader className="px-4 py-3">
                    Kelas
                  </TableHead>
                  <TableHead id="mata-kuliah" className="px-4 py-3">
                    Mata Kuliah
                  </TableHead>
                  <TableHead id="dosen" className="px-4 py-3">
                    Dosen Pengampu
                  </TableHead>
                  <TableHead id="auditor" className="px-4 py-3">
                    Auditor
                  </TableHead>
                  <TableHead id="status-penugasan" className="px-4 py-3">
                    Status Penugasan
                  </TableHead>
                </TableHeader>

                <TableBody>
                  {periodClasses.map((item) => {
                    const existingAuditorId = existingAuditMap.get(item.id);
                    const selectedAuditorId =
                      assignments[item.id] ?? existingAuditorId ?? "";

                    const alreadyAssigned = Boolean(existingAuditorId);

                    return (
                      <TableRow key={item.id} id={item.id}>
                        <TableCell className="w-28 px-4 py-3 font-medium">
                          {item.namaKelas}
                        </TableCell>

                        <TableCell className="min-w-52 px-4 py-3">
                          <div className="space-y-1">
                            <p className="text-xs font-medium leading-none">
                              {item.mataKuliahNama}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {item.mataKuliahKode}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="min-w-44 px-4 py-3">
                          {item.dosenNama}
                        </TableCell>

                        <TableCell className="w-72 px-4 py-3">
                          <Select
                            aria-label={`Auditor untuk kelas ${item.namaKelas}`}
                            placeholder="Pilih auditor"
                            selectedKey={selectedAuditorId || null}
                            onSelectionChange={(key) =>
                              setAssignments((current) => ({
                                ...current,
                                [item.id]: key?.toString() ?? "",
                              }))
                            }
                            isDisabled={alreadyAssigned || isPending}
                            className="w-full"
                          >
                            <SelectTrigger size="sm" className="w-full">
                              <SelectValue />
                            </SelectTrigger>

                            <SelectContent>
                              {auditors.map((auditor) => (
                                <SelectItem
                                  key={auditor.id}
                                  id={auditor.id}
                                  textValue={`${auditor.name}${auditor.nidnNim ? ` ${auditor.nidnNim}` : ""}`}
                                >
                                  {auditor.name}
                                  {auditor.nidnNim ? ` · ${auditor.nidnNim}` : ""}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>

                        <TableCell className="px-4 py-3">
                          <Badge className={`border px-2 py-1 ${alreadyAssigned ? "bg-green-100 border-green-300 text-green-700" : "bg-yellow-50 border-yellow-300 text-yellow-600  "}`}>
                            {alreadyAssigned ? "Sudah dibuat" : "Belum dibuat"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {selectedPeriod &&
            selectedPeriod.status !== "draft" &&
            selectedPeriod.status !== "berjalan" && (
              <p className="text-sm text-muted-foreground">
                Periode dengan status {getStatusLabel(selectedPeriod.status)}{" "}
                tidak dapat menerima penugasan audit baru.
              </p>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
