"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  GraduationCap,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { ProdiFormDialog } from "./prodi-form-dialog";
import { deleteProdiAction } from "@/app/dashboard/admin/prodi/action";

import type { ProdiItem } from "./types";

type Props = {
  prodis: ProdiItem[];
};

export function ProdiManagement({ prodis }: Props) {
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedProdi, setSelectedProdi] =
    useState<ProdiItem | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<ProdiItem | null>(null);

  const [isPending, startTransition] = useTransition();

  const filteredProdis = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return prodis;

    return prodis.filter(
      (item) =>
        item.kode.toLowerCase().includes(keyword) ||
        item.nama.toLowerCase().includes(keyword),
    );
  }, [prodis, search]);

  function openCreateDialog() {
    setSelectedProdi(null);
    setDialogOpen(true);
  }

  function openEditDialog(item: ProdiItem) {
    setSelectedProdi(item);
    setDialogOpen(true);
  }

  function handleDelete() {
    if (!deleteTarget) return;

    startTransition(async () => {
      const result = await deleteProdiAction(deleteTarget.id);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setDeleteTarget(null);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Program Studi
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Kelola data program studi yang terdaftar dalam sistem.
          </p>
        </div>

        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 size-4" />
          Tambah Prodi
        </Button>
      </div>

      <div className="rounded-sm border bg-card p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-sm bg-muted">
            <GraduationCap className="size-5 text-muted-foreground" />
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
              Total Program Studi
            </p>

            <p className="text-2xl font-semibold">
              {prodis.length}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-sm border bg-card">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Daftar Program Studi</h2>
            <p className="text-sm text-muted-foreground">
              {filteredProdis.length} dari {prodis.length} program studi
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

            <Input
              placeholder="Cari kode atau nama prodi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                <th className="px-5 py-3 font-medium">No.</th>
                <th className="px-5 py-3 font-medium">Kode Prodi</th>
                <th className="px-5 py-3 font-medium">Nama Program Studi</th>
                <th className="px-5 py-3 text-right font-medium">
                  Aksi
                </th>
              </tr>
            </thead>

            <tbody>
              {filteredProdis.length > 0 ? (
                filteredProdis.map((item, index) => (
                  <tr
                    key={item.id}
                    className="border-b last:border-0 hover:bg-muted/30"
                  >
                    <td className="px-5 py-4 text-muted-foreground">
                      {index + 1}
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded border bg-muted px-2 py-1 font-medium">
                        {item.kode}
                      </span>
                    </td>

                    <td className="px-5 py-4 font-medium">
                      {item.nama}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8"
                          onClick={() => openEditDialog(item)}
                          aria-label={`Edit ${item.nama}`}
                        >
                          <Pencil className="size-4" />
                        </Button>

                        <Button
                          variant="outline"
                          size="icon"
                          className="size-8 text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus ${item.nama}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-12 text-center"
                  >
                    <p className="font-medium">
                      {search
                        ? "Program studi tidak ditemukan."
                        : "Belum ada program studi."}
                    </p>

                    <p className="mt-1 text-sm text-muted-foreground">
                      {search
                        ? "Coba gunakan kata kunci lain."
                        : "Tambahkan program studi pertama untuk memulai."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ProdiFormDialog
        key={`${dialogOpen}-${selectedProdi?.id ?? "new"}`}
        open={dialogOpen}
        prodiItem={selectedProdi}
        onClose={() => setDialogOpen(false)}
      />

      <AlertDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Hapus Program Studi?
            </AlertDialogTitle>

            <AlertDialogDescription>
              Program studi{" "}
              <strong>{deleteTarget?.nama}</strong> akan dihapus
              secara permanen. Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isPending}>
              Batal
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              isDisabled={isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isPending && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}

              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
