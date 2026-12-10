
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  createUserAction,
  updateUserAction,
} from "@/app/dashboard/admin/pengguna/action";

import {
  roleOptions,
  type ManagedUser,
  type ProdiOption,
} from "./types";

type UserFormDialogProps = {
  open: boolean;
  user: ManagedUser | null;
  prodis: ProdiOption[];
  onClose: () => void;
};

type FormValues = {
  name: string;
  email: string;
  password: string;
  role: string;
  nidnNim: string;
  prodiId: string;
  angkatan: string;
  telepon: string;
};

const emptyForm: FormValues = {
  name: "",
  email: "",
  password: "",
  role: "mahasiswa",
  nidnNim: "",
  prodiId: "",
  angkatan: "",
  telepon: "",
};

function getInitialForm(user: ManagedUser | null): FormValues {
  if (!user) return emptyForm;

  return {
    name: user.name,
    email: user.email,
    password: "",
    role: user.role,
    nidnNim: user.nidnNim ?? "",
    prodiId: user.prodiId ?? "",
    angkatan: user.angkatan?.toString() ?? "",
    telepon: user.telepon ?? "",
  };
}

export function UserFormDialog({
  open,
  user,
  prodis,
  onClose,
}: UserFormDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState<FormValues>(
    () => getInitialForm(user),
  );

  const [error, setError] = useState("");

  function updateField(field: keyof FormValues, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    startTransition(async () => {
      const payload = {
        name: form.name,
        role: form.role,
        nidnNim: form.nidnNim,
        prodiId: form.prodiId,
        angkatan: form.angkatan,
        telepon: form.telepon,
      };

      const result = user
        ? await updateUserAction(user.id, payload)
        : await createUserAction({
            ...payload,
            email: form.email,
            password: form.password,
          });

      if (!result.success) {
        setError(result.message);
        return;
      }

      onClose();
      router.refresh();
    });
  }

  return (
    <Dialog
      isOpen={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      className="sm:max-w-2xl"
    >
      <DialogHeader>
        <DialogTitle>
          {user ? "Edit Pengguna" : "Tambah Pengguna"}
        </DialogTitle>

        <DialogDescription>
          {user
            ? "Perbarui informasi dan hak akses pengguna."
            : "Buat akun baru untuk mengakses sistem Audit Mutu."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          {/* Nama */}
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="name">Nama lengkap</Label>
            <Input
              id="name"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Masukkan nama lengkap"
            />
          </div>

          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              required
              type="email"
              disabled={!!user}
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="nama@universitas.ac.id"
            />
          </div>

          {/* Password */}
          {!user && (
            <div className="space-y-2">
              <Label htmlFor="password">Password awal</Label>
              <Input
                id="password"
                required
                type="password"
                minLength={8}
                value={form.password}
                onChange={(e) =>
                  updateField("password", e.target.value)
                }
                placeholder="Minimal 8 karakter"
              />
            </div>
          )}

          {/* Role */}
          <div className="space-y-2">
            <Label htmlFor="role">Role pengguna</Label>

            <Select
              selectedKey={form.role}
              onSelectionChange={(key) => {
                if (key !== null) {
                  updateField("role", String(key));
                }
              }}
            >
              <SelectTrigger className="w-75">
                <SelectValue>
                  {({ selectedText }) => selectedText || "Pilih role pengguna"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                {roleOptions.map((role) => (
                  <SelectItem key={role.value} id={role.value}>
                    {role.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* NIDN / NIM */}
          <div className="space-y-2">
            <Label htmlFor="nidnNim">NIDN / NIM</Label>
            <Input
              id="nidnNim"
              value={form.nidnNim}
              onChange={(e) =>
                updateField("nidnNim", e.target.value)
              }
              placeholder="Masukkan NIDN atau NIM"
            />
          </div>

          {/* Program Studi */}
          <div className="space-y-2">
            <Label htmlFor="prodiId">Program studi</Label>

            <Select
              selectedKey={form.prodiId || "none"}
              onSelectionChange={(key) => {
                updateField("prodiId", key === null || key === "none" ? "" : String(key));
              }}
            >
              <SelectTrigger className="w-75">
                <SelectValue>
                  {({ selectedText }) => selectedText || "Pilih program studi"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                <SelectItem id="none">
                  Belum ditentukan
                </SelectItem>

                {prodis.map((item) => (
                  <SelectItem key={item.id} id={item.id}>
                    {item.kode} — {item.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Angkatan */}
          <div className="space-y-2">
            <Label htmlFor="angkatan">Angkatan</Label>
            <Input
              id="angkatan"
              type="number"
              min={1900}
              max={2100}
              value={form.angkatan}
              onChange={(e) =>
                updateField("angkatan", e.target.value)
              }
              placeholder="Contoh: 2026"
            />
          </div>

          {/* Telepon */}
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="telepon">Nomor telepon</Label>
            <Input
              id="telepon"
              type="tel"
              value={form.telepon}
              onChange={(e) =>
                updateField("telepon", e.target.value)
              }
              placeholder="08xxxxxxxxxx"
            />
          </div>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {/* Actions */}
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
            {isPending
              ? "Menyimpan..."
              : user
                ? "Simpan perubahan"
                : "Buat pengguna"}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
