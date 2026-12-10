
import type { Role } from "@/db/schema";

export type ManagedUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  nidnNim: string | null;
  prodiId: string | null;
  prodiNama: string | null;
  angkatan: number | null;
  telepon: string | null;
  aktif: boolean;
  createdAt: string;
};

export type ProdiOption = {
  id: string;
  kode: string;
  nama: string;
};

export const roleLabels: Record<Role, string> = {
  admin: "Administrator",
  auditor: "Auditor",
  dosen: "Dosen",
  mahasiswa: "Mahasiswa",
  pimpinan: "Pimpinan",
};

export const roleOptions: { value: Role; label: string }[] = [
  { value: "admin", label: "Administrator" },
  { value: "auditor", label: "Auditor" },
  { value: "dosen", label: "Dosen" },
  { value: "mahasiswa", label: "Mahasiswa" },
  { value: "pimpinan", label: "Pimpinan" },
];
