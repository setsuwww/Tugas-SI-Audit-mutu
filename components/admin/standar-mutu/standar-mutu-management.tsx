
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  createStandarMutuAction,
  updateStandarMutuAction,
  toggleStandarMutuAction,
  deleteStandarMutuAction,
} from "@/app/dashboard/admin/standar-mutu/action";

type Item = {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  acuan: string | null;
  aktif: boolean;
};

type FormValues = {
  kode: string;
  nama: string;
  deskripsi: string;
  acuan: string;
};

const emptyForm: FormValues = {
  kode: "",
  nama: "",
  deskripsi: "",
  acuan: "",
};

export function StandarMutuManagement({ items }: { items: Item[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<Item | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [isPending, startTransition] = useTransition();

  const filteredItems = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return items.filter(
      (item) =>
        !keyword ||
        item.kode.toLowerCase().includes(keyword) ||
        item.nama.toLowerCase().includes(keyword) ||
        (item.acuan ?? "").toLowerCase().includes(keyword),
    );
  }, [items, search]);

  function updateField(field: keyof FormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openCreate() {
    setSelected(null);
    setForm(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(item: Item) {
    setSelected(item);
    setForm({
      kode: item.kode,
      nama: item.nama,
      deskripsi: item.deskripsi ?? "",
      acuan: item.acuan ?? "",
    });
    setDialogOpen(true);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    startTransition(async () => {
      const payload = {
        ...form,
        deskripsi: form.deskripsi || null,
        acuan: form.acuan || null,
      };

      const result = selected
        ? await updateStandarMutuAction(selected.id, payload)
        : await createStandarMutuAction(payload);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setDialogOpen(false);
      router.refresh();
    });
  }

  function handleToggle(item: Item) {
    startTransition(async () => {
      const result = await toggleStandarMutuAction(item.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  function handleDelete(item: Item) {
    if (!window.confirm(`Hapus standar mutu "${item.nama}"?`)) return;

    startTransition(async () => {
      const result = await deleteStandarMutuAction(item.id);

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
          <h1 className="text-2xl font-semibold tracking-tight">Standar Mutu</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola standar dan acuan mutu pembelajaran.
          </p>
        </div>

        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Tambah Standar
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Standar", value: items.length },
          { label: "Standar Aktif", value: activeCount },
          { label: "Nonaktif", value: items.length - activeCount },
        ].map((stat) => (
          <div key={stat.label} className="rounded-sm border bg-card p-5">
            <p className="text-sm text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-sm border bg-card">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Daftar Standar Mutu</h2>
            <p className="text-sm text-muted-foreground">
              Menampilkan {filteredItems.length} dari {items.length} data
            </p>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kode atau nama..."
              className="pl-9 sm:w-72"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableHead isRowHeader>Kode</TableHead>
              <TableHead>Nama Standar</TableHead>
              <TableHead>Acuan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Aksi</TableHead>
            </TableHeader>

            <TableBody>
              {filteredItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.kode}</TableCell>
                  <TableCell>
                    <p className="font-medium">{item.nama}</p>
                    {item.deskripsi && (
                      <p className="mt-1 max-w-sm truncate text-xs text-muted-foreground">
                        {item.deskripsi}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>{item.acuan || "—"}</TableCell>
                  <TableCell>
                    <span className={item.aktif
                      ? "rounded-sm bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"
                      : "rounded-sm bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600"
                    }>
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
                        aria-label="Edit standar mutu"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8"
                        onClick={() => handleToggle(item)}
                        isDisabled={isPending}
                        aria-label="Ubah status standar"
                      >
                        <Power className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8 text-destructive"
                        onClick={() => handleDelete(item)}
                        isDisabled={isPending}
                        aria-label="Hapus standar mutu"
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
                    {search ? "Standar mutu tidak ditemukan." : "Belum ada standar mutu."}
                  </TableCell>
                  {Array.from({ length: 4 }, (_, index) => (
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
        onOpenChange={(value) => !value && setDialogOpen(false)}
        className="sm:max-w-xl"
      >
        <DialogHeader>
          <DialogTitle>
            {selected ? "Edit Standar Mutu" : "Tambah Standar Mutu"}
          </DialogTitle>
          <DialogDescription>
            Lengkapi informasi standar mutu pembelajaran.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Kode Standar</Label>
            <Input
              required
              maxLength={30}
              value={form.kode}
              onChange={(event) => updateField("kode", event.target.value)}
              placeholder="Contoh: SPMI-PEMB-01"
            />
          </div>

          <div className="space-y-2">
            <Label>Nama Standar</Label>
            <Input
              required
              maxLength={150}
              value={form.nama}
              onChange={(event) => updateField("nama", event.target.value)}
              placeholder="Contoh: Standar Proses Pembelajaran"
            />
          </div>

          <div className="space-y-2">
            <Label>Acuan</Label>
            <Input
              value={form.acuan}
              onChange={(event) => updateField("acuan", event.target.value)}
              placeholder="Contoh: SN-Dikti / ISO 9001"
            />
          </div>

          <div className="space-y-2">
            <Label>Deskripsi</Label>
            <textarea
              value={form.deskripsi}
              onChange={(event) => updateField("deskripsi", event.target.value)}
              rows={3}
              maxLength={1000}
              className="w-full rounded-sm border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              placeholder="Deskripsi standar mutu..."
            />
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
              {isPending ? "Menyimpan..." : selected ? "Simpan Perubahan" : "Tambah"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
