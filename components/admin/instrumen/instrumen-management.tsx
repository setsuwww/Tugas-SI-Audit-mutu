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
  createInstrumenAction,
  updateInstrumenAction,
  toggleInstrumenAction,
  deleteInstrumenAction,
} from "@/app/dashboard/admin/instrumen/action";

const kategoriOptions = [
  { value: "rps", label: "Rencana Pembelajaran (RPS)" },
  { value: "pelaksanaan", label: "Pelaksanaan Pembelajaran" },
  { value: "kehadiran", label: "Kehadiran" },
  { value: "penilaian", label: "Penilaian" },
  { value: "evaluasi", label: "Evaluasi" },
  { value: "lainnya", label: "Lainnya" },
] as const;

type Kategori = (typeof kategoriOptions)[number]["value"];

type StandardOption = {
  id: string;
  kode: string;
  nama: string;
  aktif: boolean;
};

type InstrumentItem = {
  id: string;
  standarId: string;
  standarKode: string;
  standarNama: string;
  kode: string;
  kategori: Kategori;
  pertanyaan: string;
  panduanBukti: string | null;
  bobot: number;
  wajibBukti: boolean;
  urutan: number;
  aktif: boolean;
};

type Props = {
  items: InstrumentItem[];
  standards: StandardOption[];
};

type FormValues = {
  standarId: string;
  kode: string;
  kategori: Kategori;
  pertanyaan: string;
  panduanBukti: string;
  bobot: string;
  wajibBukti: boolean;
  urutan: string;
};

const emptyForm: FormValues = {
  standarId: "",
  kode: "",
  kategori: "rps",
  pertanyaan: "",
  panduanBukti: "",
  bobot: "1",
  wajibBukti: false,
  urutan: "0",
};

function getKategoriLabel(value: Kategori) {
  return kategoriOptions.find((item) => item.value === value)?.label ?? value;
}

export function InstrumenManagement({ items, standards }: Props) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [filterStandard, setFilterStandard] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<InstrumentItem | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [isPending, startTransition] = useTransition();

  const activeStandards = standards.filter((item) => item.aktif);

  const filteredItems = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return items.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.kode.toLowerCase().includes(keyword) ||
        item.pertanyaan.toLowerCase().includes(keyword) ||
        item.standarNama.toLowerCase().includes(keyword) ||
        item.standarKode.toLowerCase().includes(keyword);

      const matchesStandard =
        filterStandard === "all" || item.standarId === filterStandard;

      const matchesStatus =
        filterStatus === "all" ||
        (filterStatus === "active" && item.aktif) ||
        (filterStatus === "inactive" && !item.aktif);

      return matchesSearch && matchesStandard && matchesStatus;
    });
  }, [items, search, filterStandard, filterStatus]);

  function updateField(field: keyof FormValues, value: string | boolean) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openCreate() {
    setSelected(null);
    setForm({
      ...emptyForm,
      standarId: activeStandards[0]?.id ?? "",
    });
    setDialogOpen(true);
  }

  function openEdit(item: InstrumentItem) {
    setSelected(item);
    setForm({
      standarId: item.standarId,
      kode: item.kode,
      kategori: item.kategori,
      pertanyaan: item.pertanyaan,
      panduanBukti: item.panduanBukti ?? "",
      bobot: String(item.bobot),
      wajibBukti: item.wajibBukti,
      urutan: String(item.urutan),
    });
    setDialogOpen(true);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.standarId) {
      toast.error("Pilih standar mutu terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      try {
        const payload = {
          ...form,
          bobot: Number(form.bobot),
          urutan: Number(form.urutan),
          panduanBukti: form.panduanBukti || null,
        };

        const result = selected
          ? await updateInstrumenAction(selected.id, payload)
          : await createInstrumenAction(payload);

        if (!result.success) {
          toast.error(result.message);
          return;
        }

        toast.success(result.message);
        setDialogOpen(false);
        router.refresh();
      } catch (error) {
        console.error("[INSTRUMEN SUBMIT]", error);
        toast.error("Terjadi kesalahan saat menyimpan instrumen.");
      }
    });
  }

  function handleToggle(item: InstrumentItem) {
    startTransition(async () => {
      const result = await toggleInstrumenAction(item.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  function handleDelete(item: InstrumentItem) {
    if (!window.confirm(`Hapus instrumen "${item.kode}"?`)) return;

    startTransition(async () => {
      const result = await deleteInstrumenAction(item.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  const activeCount = items.filter((item) => item.aktif).length;
  const inactiveCount = items.length - activeCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Instrumen Audit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola pertanyaan dan checklist audit mutu pembelajaran.
          </p>
        </div>

        <Button onClick={openCreate} isDisabled={activeStandards.length === 0}>
          <Plus className="mr-2 size-4" />
          Tambah Instrumen
        </Button>
      </div>

      {activeStandards.length === 0 && (
        <div className="border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
          Belum ada standar mutu aktif. Aktifkan atau tambahkan standar mutu
          terlebih dahulu sebelum membuat instrumen.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total Instrumen", value: items.length },
          { label: "Instrumen Aktif", value: activeCount },
          { label: "Nonaktif", value: inactiveCount },
        ].map((stat) => (
          <div key={stat.label} className="rounded-sm border bg-card p-5">
            <p className="text-sm text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-sm border bg-card">
        <div className="flex flex-col gap-3 border-b p-4">
          <div>
            <h2 className="font-semibold">Daftar Instrumen</h2>
            <p className="text-sm text-muted-foreground">
              Menampilkan {filteredItems.length} dari {items.length} instrumen
            </p>
          </div>

          <div className="grid gap-2 md:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari kode atau pertanyaan..."
                className="pl-9"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Select
                selectedKey={filterStandard}
                onSelectionChange={(key) => {
                  if (key !== null) setFilterStandard(String(key));
                }}
              >
                <SelectTrigger className="w-80">
                  <SelectValue>
                    {({ selectedText }) => selectedText || "Semua Standar"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem id="all" textValue="Semua Standar">
                    Semua Standar
                  </SelectItem>
                  {standards.map((item) => (
                    <SelectItem
                      key={item.id}
                      id={item.id}
                      textValue={`${item.kode} — ${item.nama}`}
                    >
                      {item.kode} — {item.nama}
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
                <SelectTrigger className="w-60">
                  <SelectValue>
                    {({ selectedText }) => selectedText || "Semua Status"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem id="all" textValue="Semua Status">
                    Semua Status
                  </SelectItem>
                  <SelectItem id="active" textValue="Aktif">
                    Aktif
                  </SelectItem>
                  <SelectItem id="inactive" textValue="Nonaktif">
                    Nonaktif
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableHead isRowHeader>Kode</TableHead>
              <TableHead>Pertanyaan Instrumen</TableHead>
              <TableHead>Standar Mutu</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead>Bobot</TableHead>
              <TableHead>Bukti</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Aksi</TableHead>
            </TableHeader>

            <TableBody>
              {filteredItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.kode}</TableCell>
                  <TableCell>
                    <p className="max-w-md">{item.pertanyaan}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Urutan: {item.urutan}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{item.standarKode}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.standarNama}
                    </p>
                  </TableCell>
                  <TableCell>{getKategoriLabel(item.kategori)}</TableCell>
                  <TableCell>{item.bobot}</TableCell>
                  <TableCell>
                    {item.wajibBukti ? "Wajib" : "Opsional"}
                  </TableCell>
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
                        aria-label="Edit instrumen"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8"
                        onClick={() => handleToggle(item)}
                        isDisabled={isPending}
                        aria-label="Ubah status instrumen"
                      >
                        <Power className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8 text-destructive"
                        onClick={() => handleDelete(item)}
                        isDisabled={isPending}
                        aria-label="Hapus instrumen"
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
                    {items.length === 0
                      ? "Belum ada instrumen. Tambahkan instrumen pertama."
                      : "Instrumen tidak ditemukan."}
                  </TableCell>
                  {Array.from({ length: 7 }, (_, index) => (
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
        className="sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>
            {selected ? "Edit Instrumen" : "Tambah Instrumen"}
          </DialogTitle>
          <DialogDescription>
            Isi pertanyaan checklist yang akan digunakan dalam audit mutu.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Standar Mutu</Label>
              <Select
                selectedKey={form.standarId || null}
                onSelectionChange={(key) => {
                  if (key !== null) updateField("standarId", String(key));
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {({ selectedText }) => selectedText || "Pilih standar mutu"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {standards
                    .filter(
                      (item) => item.aktif || item.id === selected?.standarId,
                    )
                    .map((item) => (
                      <SelectItem
                        key={item.id}
                        id={item.id}
                        textValue={`${item.kode} — ${item.nama}`}
                      >
                        {item.kode} — {item.nama}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Kode Instrumen</Label>
              <Input
                required
                maxLength={30}
                value={form.kode}
                onChange={(event) => updateField("kode", event.target.value)}
                placeholder="Contoh: INS-001"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Kategori</Label>
              <Select
                selectedKey={form.kategori}
                onSelectionChange={(key) => {
                  if (key !== null) updateField("kategori", String(key));
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {({ selectedText }) => selectedText || "Pilih kategori"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {kategoriOptions.map((item) => (
                    <SelectItem
                      key={item.value}
                      id={item.value}
                      textValue={item.label}
                    >
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Pertanyaan Instrumen</Label>
              <textarea
                required
                minLength={5}
                value={form.pertanyaan}
                onChange={(event) =>
                  updateField("pertanyaan", event.target.value)
                }
                rows={3}
                className="w-full rounded-sm border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                placeholder="Contoh: Apakah dosen menyediakan RPS sebelum perkuliahan dimulai?"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label>Panduan Bukti</Label>
              <textarea
                value={form.panduanBukti}
                onChange={(event) =>
                  updateField("panduanBukti", event.target.value)
                }
                rows={2}
                maxLength={1000}
                className="w-full rounded-sm border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                placeholder="Contoh: Dokumen RPS yang telah disahkan."
              />
            </div>

            <div className="space-y-2">
              <Label>Bobot</Label>
              <Input
                required
                type="number"
                min={1}
                max={100}
                value={form.bobot}
                onChange={(event) => updateField("bobot", event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Urutan Checklist</Label>
              <Input
                required
                type="number"
                min={0}
                max={9999}
                value={form.urutan}
                onChange={(event) => updateField("urutan", event.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-3 rounded-sm border p-3">
                <input
                  type="checkbox"
                  checked={form.wajibBukti}
                  onChange={(event) =>
                    updateField("wajibBukti", event.target.checked)
                  }
                  className="size-4 accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium">Bukti wajib</span>
                  <span className="block text-xs text-muted-foreground">
                    Auditor wajib memeriksa bukti untuk instrumen ini.
                  </span>
                </span>
              </label>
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
                  : "Tambah Instrumen"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
