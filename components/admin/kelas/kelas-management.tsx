"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Search, Pencil, Trash2, School } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { createKelasAction, updateKelasAction, deleteKelasAction } from "@/app/dashboard/admin/kelas/action";

type MataKuliahOption = {
  id: string;
  kode: string;
  nama: string;
  sks: number;
  prodiId: string;
};

type PeriodeOption = {
  id: string;
  tahun: string;
  semester: "ganjil" | "genap";
  aktif: boolean;
};

type DosenOption = {
  id: string;
  name: string;
  nidnNim: string | null;
  prodiId: string | null;
};

type KelasItem = {
  id: string;
  mataKuliahId: string;
  periodeAkademikId: string;
  dosenId: string;
  namaKelas: string;
  kuota: number | null;
  jadwal: string | null;
  jumlahPertemuanRencana: number;
  kodeMK: string;
  namaMK: string;
  sks: number;
  prodiId: string;
  namaDosen: string;
  tahun: string;
  semester: "ganjil" | "genap";
};

type Props = {
  items: KelasItem[];
  mataKuliahOptions: MataKuliahOption[];
  periodeOptions: PeriodeOption[];
  dosenOptions: DosenOption[];
};

type FormValues = {
  mataKuliahId: string;
  periodeAkademikId: string;
  dosenId: string;
  namaKelas: string;
  kuota: string;
  jadwal: string;
  jumlahPertemuanRencana: string;
};

const emptyForm: FormValues = {
  mataKuliahId: "",
  periodeAkademikId: "",
  dosenId: "",
  namaKelas: "",
  kuota: "",
  jadwal: "",
  jumlahPertemuanRencana: "16",
};

export function KelasManagement({
  items,
  mataKuliahOptions,
  periodeOptions,
  dosenOptions,
}: Props) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [filterPeriode, setFilterPeriode] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<KelasItem | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [isPending, startTransition] = useTransition();

  const selectedMataKuliah = mataKuliahOptions.find(
    (item) => item.id === form.mataKuliahId,
  );

  const filteredDosenOptions = dosenOptions.filter(
    (dosen) => dosen.prodiId === selectedMataKuliah?.prodiId,
  );

  const filteredItems = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return items.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.kodeMK.toLowerCase().includes(keyword) ||
        item.namaMK.toLowerCase().includes(keyword) ||
        item.namaKelas.toLowerCase().includes(keyword) ||
        item.namaDosen.toLowerCase().includes(keyword);

      const matchesPeriode =
        filterPeriode === "all" ||
        item.periodeAkademikId === filterPeriode;

      return matchesSearch && matchesPeriode;
    });
  }, [items, search, filterPeriode]);

  function updateField(field: keyof FormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openCreate() {
    setSelected(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(item: KelasItem) {
    setSelected(item);
    setForm({
      mataKuliahId: item.mataKuliahId,
      periodeAkademikId: item.periodeAkademikId,
      dosenId: item.dosenId,
      namaKelas: item.namaKelas,
      kuota: item.kuota?.toString() ?? "",
      jadwal: item.jadwal ?? "",
      jumlahPertemuanRencana: String(item.jumlahPertemuanRencana),
    });
    setDialogOpen(true);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    startTransition(async () => {
      const payload = {
        ...form,
        kuota: form.kuota ? Number(form.kuota) : null,
        jadwal: form.jadwal || null,
        jumlahPertemuanRencana: Number(form.jumlahPertemuanRencana),
      };

      const result = selected
        ? await updateKelasAction(selected.id, payload)
        : await createKelasAction(payload);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setDialogOpen(false);
      router.refresh();
    });
  }

  function handleDelete(item: KelasItem) {
    if (!window.confirm(`Hapus kelas ${item.namaMK} - ${item.namaKelas}?`)) {
      return;
    }

    startTransition(async () => {
      const result = await deleteKelasAction(item.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  const currentPeriodCount = items.filter((item) => {
    const period = periodeOptions.find(
      (option) => option.id === item.periodeAkademikId,
    );

    return period?.aktif;
  }).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Kelas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola pembukaan kelas, dosen pengampu, dan periode akademik.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Tambah Kelas
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-sm border bg-card p-5">
          <div className="flex items-center gap-3">
            <School className="size-5 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Total Kelas</p>
          </div>
          <p className="mt-2 text-2xl font-semibold">{items.length}</p>
        </div>

        <div className="rounded-sm border bg-card p-5">
          <p className="text-sm text-muted-foreground">Kelas Periode Aktif</p>
          <p className="mt-2 text-2xl font-semibold">{currentPeriodCount}</p>
        </div>

        <div className="rounded-sm border bg-card p-5">
          <p className="text-sm text-muted-foreground">Mata Kuliah Tersedia</p>
          <p className="mt-2 text-2xl font-semibold">
            {mataKuliahOptions.length}
          </p>
        </div>
      </div>

      <div className="rounded-sm border bg-card">
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold">Daftar Kelas</h2>
            <p className="text-sm text-muted-foreground">
              Menampilkan {filteredItems.length} dari {items.length} kelas
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari mata kuliah, kelas, dosen..."
                className="pl-9 sm:w-72"
              />
            </div>

            <Select
              selectedKey={filterPeriode}
              onSelectionChange={(key) => {
                if (key !== null) setFilterPeriode(String(key));
              }}
              className="w-full sm:w-64"
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {({ selectedText }) => selectedText || "Semua Periode"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                <SelectItem id="all" textValue="Semua Periode">
                  Semua Periode
                </SelectItem>

                {periodeOptions.map((item) => {
                  const label = `${item.tahun} — ${item.semester}${item.aktif ? " (Aktif)" : ""}`;

                  return (
                    <SelectItem key={item.id} id={item.id} textValue={label}>
                      {label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableHead isRowHeader>Mata Kuliah</TableHead>
              <TableHead>Kelas</TableHead>
              <TableHead>Dosen Pengampu</TableHead>
              <TableHead>Periode</TableHead>
              <TableHead>Jadwal</TableHead>
              <TableHead>Kuota</TableHead>
              <TableHead>Aksi</TableHead>
            </TableHeader>

            <TableBody>
              {filteredItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <p className="font-medium">{item.namaMK}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.kodeMK} · {item.sks} SKS
                    </p>
                  </TableCell>

                  <TableCell className="font-medium">
                    {item.namaKelas}
                  </TableCell>

                  <TableCell>{item.namaDosen}</TableCell>

                  <TableCell>
                    <p>{item.tahun}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {item.semester}
                    </p>
                  </TableCell>

                  <TableCell>
                    {item.jadwal || "Belum ditentukan"}
                  </TableCell>

                  <TableCell>{item.kuota ?? "—"}</TableCell>

                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button
                        size="icon" variant="outline" className="size-8" onClick={() => openEdit(item)}
                        aria-label="Edit kelas"
                      >
                        <Pencil className="size-4" />
                      </Button>

                      <Button
                        size="icon" variant="outline" className="size-8 text-destructive" onClick={() => handleDelete(item)}
                        isDisabled={isPending} aria-label="Hapus kelas"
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
                    {search || filterPeriode !== "all" ? "Kelas tidak ditemukan." : "Belum ada kelas yang dibuka."}
                  </TableCell>

                  {Array.from({ length: 6 }, (_, index) => (<TableCell key={index} />))}
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog
        isOpen={dialogOpen}
        onOpenChange={(value) => !value && setDialogOpen(false)}
        className="sm:max-w-xl"
      >
        <DialogHeader>
          <DialogTitle>
            {selected ? "Edit Kelas" : "Buka Kelas Baru"}
          </DialogTitle>
          <DialogDescription>
            Tentukan mata kuliah, periode akademik, dan dosen pengampu.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Mata Kuliah</Label>

            <Select
              selectedKey={form.mataKuliahId || null}
              onSelectionChange={(key) => {
                const mataKuliahId = key === null ? "" : String(key);

                setForm((current) => ({
                  ...current,
                  mataKuliahId,
                  dosenId: "",
                }));
              }}
              className="w-full"
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {({ selectedText }) => selectedText || "Pilih mata kuliah"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                {mataKuliahOptions.map((item) => {
                  const label = `${item.kode} — ${item.nama} (${item.sks} SKS)`;

                  return (
                    <SelectItem key={item.id} id={item.id} textValue={label}>
                      {label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Periode Akademik</Label>

              <Select
                selectedKey={form.periodeAkademikId || null}
                onSelectionChange={(key) =>
                  updateField("periodeAkademikId", key === null ? "" : String(key))
                }
                className="w-full"
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {({ selectedText }) => selectedText || "Pilih periode"}
                  </SelectValue>
                </SelectTrigger>

                <SelectContent>
                  {periodeOptions.map((item) => {
                    const label = `${item.tahun} — ${item.semester}${item.aktif ? " (Aktif)" : ""}`;

                    return (
                      <SelectItem key={item.id} id={item.id} textValue={label}>
                        {label}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Dosen Pengampu</Label>

              <Select
                selectedKey={form.dosenId || null}
                onSelectionChange={(key) =>
                  updateField("dosenId", key === null ? "" : String(key))
                }
                isDisabled={!form.mataKuliahId || filteredDosenOptions.length === 0}
                className="w-full"
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {({ selectedText }) =>
                      selectedText ||
                      (!form.mataKuliahId
                        ? "Pilih mata kuliah terlebih dahulu"
                        : "Pilih dosen pengampu")
                    }
                  </SelectValue>
                </SelectTrigger>

                <SelectContent>
                  {filteredDosenOptions.map((item) => {
                    const label = `${item.name}${item.nidnNim ? ` — ${item.nidnNim}` : ""}`;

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

              {form.mataKuliahId && filteredDosenOptions.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Belum ada dosen aktif pada program studi mata kuliah ini.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Nama / Kode Kelas</Label>
              <Input
                required
                maxLength={50}
                value={form.namaKelas}
                onChange={(e) => updateField("namaKelas", e.target.value)}
                placeholder="Contoh: A atau Reguler-1"
              />
            </div>

            <div className="space-y-2">
              <Label>Kuota Mahasiswa</Label>
              <Input
                type="number"
                min={1}
                value={form.kuota}
                onChange={(e) => updateField("kuota", e.target.value)}
                placeholder="Contoh: 40"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Jadwal</Label>
              <Input
                value={form.jadwal}
                onChange={(e) => updateField("jadwal", e.target.value)}
                placeholder="Contoh: Senin 08.00-10.30"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Rencana Jumlah Pertemuan</Label>
              <Input
                required
                type="number"
                min={1}
                max={50}
                value={form.jumlahPertemuanRencana}
                onChange={(e) =>
                  updateField("jumlahPertemuanRencana", e.target.value)
                }
              />
            </div>
          </div>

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
                  : "Buka Kelas"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
