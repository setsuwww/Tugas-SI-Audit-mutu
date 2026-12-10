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
  createMataKuliahAction,
  updateMataKuliahAction,
  toggleMataKuliahAction,
  deleteMataKuliahAction,
} from "@/app/dashboard/admin/mata-kuliah/action";

type ProdiOption = {
  id: string;
  kode: string;
  nama: string;
};

type MataKuliahItem = {
  id: string;
  kode: string;
  nama: string;
  sks: number;
  semesterPaket: number | null;
  prodiId: string;
  prodiNama: string;
  prodiKode: string;
  deskripsi: string | null;
  aktif: boolean;
};

type Props = {
  items: MataKuliahItem[];
  prodis: ProdiOption[];
};

type FormValues = {
  kode: string;
  nama: string;
  sks: string;
  semesterPaket: string;
  prodiId: string;
  deskripsi: string;
};

const emptyForm: FormValues = {
  kode: "",
  nama: "",
  sks: "3",
  semesterPaket: "",
  prodiId: "",
  deskripsi: "",
};

export function MataKuliahManagement({ items, prodis }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filterProdi, setFilterProdi] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<MataKuliahItem | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [isPending, startTransition] = useTransition();

  const filteredItems = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return items.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.kode.toLowerCase().includes(keyword) ||
        item.nama.toLowerCase().includes(keyword) ||
        item.prodiNama.toLowerCase().includes(keyword);

      const matchesProdi =
        filterProdi === "all" || item.prodiId === filterProdi;

      return matchesSearch && matchesProdi;
    });
  }, [items, search, filterProdi]);

  function openCreate() {
    setSelected(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(item: MataKuliahItem) {
    setSelected(item);
    setForm({
      kode: item.kode,
      nama: item.nama,
      sks: String(item.sks),
      semesterPaket: item.semesterPaket?.toString() ?? "",
      prodiId: item.prodiId,
      deskripsi: item.deskripsi ?? "",
    });
    setDialogOpen(true);
  }

  function updateField(field: keyof FormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    startTransition(async () => {
      const payload = {
        ...form,
        sks: Number(form.sks),
        semesterPaket: form.semesterPaket ? Number(form.semesterPaket) : null,
        deskripsi: form.deskripsi || null,
      };

      const result = selected
        ? await updateMataKuliahAction(selected.id, payload)
        : await createMataKuliahAction(payload);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setDialogOpen(false);
      router.refresh();
    });
  }

  function handleToggle(item: MataKuliahItem) {
    startTransition(async () => {
      const result = await toggleMataKuliahAction(item.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  function handleDelete(item: MataKuliahItem) {
    if (!window.confirm(`Hapus mata kuliah ${item.nama}?`)) return;

    startTransition(async () => {
      const result = await deleteMataKuliahAction(item.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  const activeCount = items.filter((item) => item.aktif).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Mata Kuliah</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola master mata kuliah berdasarkan program studi.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Tambah Mata Kuliah
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Mata Kuliah", value: items.length },
          { label: "Mata Kuliah Aktif", value: activeCount },
          { label: "Nonaktif", value: items.length - activeCount },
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
            <h2 className="font-semibold">Daftar Mata Kuliah</h2>
            <p className="text-sm text-muted-foreground">
              Menampilkan {filteredItems.length} dari {items.length} data
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode atau nama..."
                className="pl-9 sm:w-64"
              />
            </div>

            <Select
              selectedKey={filterProdi}
              onSelectionChange={(key) => {
                if (key !== null) {
                  setFilterProdi(String(key));
                }
              }}
              className="w-full sm:w-64"
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {({ selectedText }) => selectedText || "Semua Program Studi"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                <SelectItem id="all">Semua Program Studi</SelectItem>

                {prodis.map((item) => (
                  <SelectItem key={item.id} id={item.id} textValue={`${item.kode} — ${item.nama}`}>
                    {item.kode} — {item.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableHead isRowHeader>Kode</TableHead>
              <TableHead>Mata Kuliah</TableHead>
              <TableHead>Program Studi</TableHead>
              <TableHead>SKS</TableHead>
              <TableHead>Semester</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Aksi</TableHead>
            </TableHeader>

            <TableBody>
              {filteredItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.kode}</TableCell>
                  <TableCell>
                    <p className="font-medium">{item.nama}</p>
                    {item.deskripsi && (
                      <p className="mt-1 max-w-xs truncate text-xs text-muted-foreground">
                        {item.deskripsi}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    {item.prodiKode} — {item.prodiNama}
                  </TableCell>
                  <TableCell>{item.sks}</TableCell>
                  <TableCell>{item.semesterPaket ?? "—"}</TableCell>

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
                        aria-label="Edit mata kuliah"
                      >
                        <Pencil className="size-4" />
                      </Button>

                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8"
                        onClick={() => handleToggle(item)}
                        isDisabled={isPending}
                        aria-label="Ubah status"
                      >
                        <Power className="size-4" />
                      </Button>

                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8 text-destructive"
                        onClick={() => handleDelete(item)}
                        isDisabled={isPending}
                        aria-label="Hapus mata kuliah"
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
                    {search || filterProdi !== "all"
                      ? "Mata kuliah tidak ditemukan."
                      : "Belum ada data mata kuliah."}
                  </TableCell>
                  {Array.from({ length: 6 }, (_, i) => (
                    <TableCell key={i} />
                  ))}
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
            {selected ? "Edit Mata Kuliah" : "Tambah Mata Kuliah"}
          </DialogTitle>
          <DialogDescription>
            Lengkapi informasi master mata kuliah.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Kode Mata Kuliah</Label>
              <Input
                required
                maxLength={20}
                value={form.kode}
                onChange={(e) => updateField("kode", e.target.value)}
                placeholder="Contoh: IF101"
              />
            </div>

            <div className="space-y-2">
              <Label>Nama Mata Kuliah</Label>
              <Input
                required
                value={form.nama}
                onChange={(e) => updateField("nama", e.target.value)}
                placeholder="Contoh: Algoritma"
              />
            </div>

            <div className="space-y-2">
              <Label>Program Studi</Label>

              <Select
                selectedKey={form.prodiId || null}
                onSelectionChange={(key) => {
                  if (key !== null) {
                    updateField("prodiId", String(key));
                  }
                }}
                className="w-full"
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {({ selectedText }) =>
                      selectedText || "Pilih program studi"
                    }
                  </SelectValue>
                </SelectTrigger>

                <SelectContent>
                  {prodis.map((item) => (
                    <SelectItem key={item.id} id={item.id} textValue={`${item.kode} — ${item.nama}`}>
                      {item.kode} — {item.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Jumlah SKS</Label>
              <Input
                required
                type="number"
                min={1}
                max={12}
                value={form.sks}
                onChange={(e) => updateField("sks", e.target.value)}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Semester Paket</Label>

              <Select
                selectedKey={form.semesterPaket || "none"}
                onSelectionChange={(key) => {
                  if (key !== null) {
                    updateField(
                      "semesterPaket",
                      key === "none" ? "" : String(key),
                    );
                  }
                }}
              >
                <SelectTrigger className="w-131.25">
                  <SelectValue>
                    {({ selectedText }) => selectedText || "Pilih semester"}
                  </SelectValue>
                </SelectTrigger>

                <SelectContent>
                  <SelectItem id="none">Tidak ditentukan</SelectItem>

                  {Array.from({ length: 14 }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} id={String(n)} textValue={`Semester ${n}`}>
                      Semester {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Deskripsi</Label>
              <textarea
                value={form.deskripsi}
                onChange={(e) => updateField("deskripsi", e.target.value)}
                rows={3}
                maxLength={1000}
                className="w-full rounded-sm border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                placeholder="Deskripsi singkat mata kuliah..."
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
                  : "Tambah"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
