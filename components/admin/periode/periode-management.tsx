
"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Search, Pencil, Trash2, Power } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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

import {
  createPeriodeAction,
  updatePeriodeAction,
  togglePeriodeAction,
  deletePeriodeAction,
} from "@/app/dashboard/admin/periode/action";

type Semester = "ganjil" | "genap";

type PeriodeItem = {
  id: string;
  tahun: string;
  semester: Semester;
  aktif: boolean;
  tanggalMulai: string | null;
  tanggalSelesai: string | null;
  jumlahKelas: number;
};

type FormValues = {
  tahun: string;
  semester: Semester;
  tanggalMulai: string;
  tanggalSelesai: string;
  aktif: boolean;
};

type Props = {
  items: PeriodeItem[];
};

const emptyForm: FormValues = {
  tahun: "",
  semester: "ganjil",
  tanggalMulai: "",
  tanggalSelesai: "",
  aktif: false,
};

const semesterLabels: Record<Semester, string> = {
  ganjil: "Ganjil",
  genap: "Genap",
};

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export function PeriodeManagement({ items }: Props) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [filterSemester, setFilterSemester] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<PeriodeItem | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);

  const [isPending, startTransition] = useTransition();

  const filteredItems = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return items.filter((item) => {
      const matchesSearch = item.tahun.toLowerCase().includes(keyword);

      const matchesSemester =
        filterSemester === "all" || item.semester === filterSemester;

      return matchesSearch && matchesSemester;
    });
  }, [items, search, filterSemester]);

  const activeCount = items.filter((item) => item.aktif).length;

  const totalKelas = items.reduce(
    (total, item) => total + item.jumlahKelas,
    0,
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

  function openCreate() {
    setSelected(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(item: PeriodeItem) {
    setSelected(item);

    setForm({
      tahun: item.tahun,
      semester: item.semester,
      tanggalMulai: item.tanggalMulai ?? "",
      tanggalSelesai: item.tanggalSelesai ?? "",
      aktif: item.aktif,
    });

    setDialogOpen(true);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const payload = {
      ...form,
      tanggalMulai: form.tanggalMulai || null,
      tanggalSelesai: form.tanggalSelesai || null,
    };

    startTransition(async () => {
      const result = selected
        ? await updatePeriodeAction(selected.id, payload)
        : await createPeriodeAction(payload);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setDialogOpen(false);
      router.refresh();
    });
  }

  function handleToggle(item: PeriodeItem) {
    const message = item.aktif
      ? `Nonaktifkan periode ${item.tahun} ${semesterLabels[item.semester]}?`
      : `Aktifkan periode ${item.tahun} ${semesterLabels[item.semester]}? Periode aktif lainnya akan dinonaktifkan.`;

    if (!window.confirm(message)) return;

    startTransition(async () => {
      const result = await togglePeriodeAction(item.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  function handleDelete(item: PeriodeItem) {
    if (
      !window.confirm(
        `Hapus periode ${item.tahun} ${semesterLabels[item.semester]}?`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await deletePeriodeAction(item.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Periode Akademik
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Kelola tahun ajaran dan semester akademik.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Tambah Periode
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "Total Periode",
            value: items.length,
          },
          {
            label: "Periode Aktif",
            value: activeCount,
          },
          {
            label: "Total Kelas Terdaftar",
            value: totalKelas,
          },
        ].map((stat) => (
          <div key={stat.label} className="rounded-sm border bg-card p-5">
            <p className="text-sm text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-sm border bg-card">
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-semibold">Daftar Periode</h2>
            <p className="text-sm text-muted-foreground">
              Menampilkan {filteredItems.length} dari {items.length} periode
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari tahun akademik..."
                className="pl-9 sm:w-64"
              />
            </div>

            <Select
              selectedKey={filterSemester}
              onSelectionChange={(key) => {
                if (key !== null) {
                  setFilterSemester(String(key));
                }
              }}
              className="w-full sm:w-48"
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {({ selectedText }) =>
                    selectedText || "Semua semester"
                  }
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                <SelectItem id="all" textValue="Semua semester">
                  Semua semester
                </SelectItem>

                <SelectItem id="ganjil" textValue="Ganjil">
                  Ganjil
                </SelectItem>

                <SelectItem id="genap" textValue="Genap">
                  Genap
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableHead isRowHeader>Tahun Akademik</TableHead>
              <TableHead>Semester</TableHead>
              <TableHead>Rentang Akademik</TableHead>
              <TableHead>Jumlah Kelas</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Aksi</TableHead>
            </TableHeader>

            <TableBody>
              {filteredItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    {item.tahun}
                  </TableCell>

                  <TableCell>
                    {semesterLabels[item.semester]}
                  </TableCell>

                  <TableCell>
                    <span className="text-sm">
                      {formatDate(item.tanggalMulai)}
                      {" — "}
                      {formatDate(item.tanggalSelesai)}
                    </span>
                  </TableCell>

                  <TableCell>{item.jumlahKelas}</TableCell>

                  <TableCell>
                    <span
                      className={
                        item.aktif
                          ? "rounded-sm bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"
                          : "rounded-sm bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600"
                      }
                    >
                      {item.aktif ? "Aktif" : "Nonaktif"}
                    </span>
                  </TableCell>

                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8"
                        onClick={() => openEdit(item)}
                        aria-label="Edit periode"
                      >
                        <Pencil className="size-4" />
                      </Button>

                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8"
                        onClick={() => handleToggle(item)}
                        isDisabled={isPending}
                        aria-label="Ubah status periode"
                      >
                        <Power className="size-4" />
                      </Button>

                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8 text-destructive"
                        onClick={() => handleDelete(item)}
                        isDisabled={isPending}
                        aria-label="Hapus periode"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}

              {filteredItems.length === 0 && (
                <TableRow>
                  <TableCell className="h-32 text-center text-muted-foreground">
                    {search || filterSemester !== "all"
                      ? "Periode akademik tidak ditemukan."
                      : "Belum ada periode akademik."}
                  </TableCell>

                  {Array.from({ length: 5 }, (_, index) => (
                    <TableCell key={index} />
                  ))}
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog
        isOpen={dialogOpen}
        onOpenChange={(value) => {
          if (!value) setDialogOpen(false);
        }}
        className="sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>
            {selected ? "Edit Periode Akademik" : "Tambah Periode Akademik"}
          </DialogTitle>

          <DialogDescription>
            Masukkan informasi tahun ajaran dan semester.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Tahun Akademik</Label>

            <Input
              required
              maxLength={9}
              value={form.tahun}
              onChange={(event) => updateField("tahun", event.target.value)}
              placeholder="Contoh: 2026/2027"
            />

            <p className="text-xs text-muted-foreground">
              Gunakan format YYYY/YYYY.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Semester</Label>

            <Select
              selectedKey={form.semester}
              onSelectionChange={(key) => {
                if (key === "ganjil" || key === "genap") {
                  updateField("semester", key);
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {({ selectedText }) =>
                    selectedText || "Pilih semester"
                  }
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                <SelectItem id="ganjil" textValue="Ganjil">
                  Ganjil
                </SelectItem>

                <SelectItem id="genap" textValue="Genap">
                  Genap
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Tanggal Mulai</Label>

              <Input
                type="date"
                value={form.tanggalMulai}
                onChange={(event) =>
                  updateField("tanggalMulai", event.target.value)
                }
              />
            </div>

            <div className="space-y-2">
              <Label>Tanggal Selesai</Label>

              <Input
                type="date"
                value={form.tanggalSelesai}
                onChange={(event) =>
                  updateField("tanggalSelesai", event.target.value)
                }
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-sm border p-3">
            <input
              type="checkbox"
              checked={form.aktif}
              onChange={(event) =>
                updateField("aktif", event.target.checked)
              }
              className="size-4 accent-primary"
            />

            <span>
              <span className="block text-sm font-medium">
                Aktifkan periode
              </span>
              <span className="block text-xs text-muted-foreground">
                Periode aktif lainnya akan dinonaktifkan.
              </span>
            </span>
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
              isDisabled={isPending}
            >
              Batal
            </Button>

            <Button type="submit" isDisabled={isPending}>
              {isPending
                ? "Menyimpan..."
                : selected
                  ? "Simpan Perubahan"
                  : "Tambah Periode"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
