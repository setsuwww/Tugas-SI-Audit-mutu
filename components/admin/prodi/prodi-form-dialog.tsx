
"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  createProdiAction,
  updateProdiAction,
} from "@/app/dashboard/admin/prodi/action";

import type { ProdiFormValues, ProdiItem } from "./types";

type Props = {
  open: boolean;
  prodiItem: ProdiItem | null;
  onClose: () => void;
};

const emptyForm: ProdiFormValues = {
  kode: "",
  nama: "",
};

function getInitialForm(
  prodiItem: ProdiItem | null,
): ProdiFormValues {
  if (!prodiItem) return emptyForm;

  return {
    kode: prodiItem.kode,
    nama: prodiItem.nama,
  };
}

export function ProdiFormDialog({
  open,
  prodiItem,
  onClose,
}: Props) {
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState<ProdiFormValues>(
    () => getInitialForm(prodiItem),
  );

  const isEditing = Boolean(prodiItem);

  function updateField(
    field: keyof ProdiFormValues,
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    startTransition(async () => {
      const result = isEditing
        ? await updateProdiAction(prodiItem!.id, form)
        : await createProdiAction(form);

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      onClose();
    });
  }

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {isEditing ? "Edit Program Studi" : "Tambah Program Studi"}
        </DialogTitle>

        <DialogDescription>
          {isEditing
            ? "Perbarui informasi program studi."
            : "Masukkan informasi program studi baru."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="kode">Kode Program Studi</Label>

          <Input
            id="kode"
            placeholder="Contoh: SI"
            value={form.kode}
            onChange={(e) => updateField("kode", e.target.value)}
            maxLength={20}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="nama">Nama Program Studi</Label>

          <Input
            id="nama"
            placeholder="Contoh: Sistem Informasi"
            value={form.nama}
            onChange={(e) => updateField("nama", e.target.value)}
            maxLength={100}
            required
          />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            isDisabled={isPending}
          >
            Batal
          </Button>

          <Button type="submit" isDisabled={isPending}>
            {isPending && (
              <Loader2 className="mr-2 size-4 animate-spin" />
            )}

            {isEditing ? "Simpan Perubahan" : "Tambah Prodi"}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
