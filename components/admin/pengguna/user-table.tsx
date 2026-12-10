
"use client";

import { Edit2, Power, Users } from "lucide-react";

import {
  roleLabels,
  type ManagedUser,
} from "./types";

type UserTableProps = {
  users: ManagedUser[];
  currentAdminId?: string;
  isPending: boolean;
  onEdit: (user: ManagedUser) => void;
  onToggleStatus: (user: ManagedUser) => void;
};

function RoleBadge({ role }: { role: ManagedUser["role"] }) {
  return (
    <span className="inline-flex rounded-sm border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600">
      {roleLabels[role]}
    </span>
  );
}

export function UserTable({
  users,
  currentAdminId,
  isPending,
  onEdit,
  onToggleStatus,
}: UserTableProps) {
  if (users.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-sm border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Users size={22} />
        </div>

        <h3 className="mt-4 text-sm font-semibold text-slate-900">
          Pengguna tidak ditemukan
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Coba ubah kata kunci atau filter pencarian.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-sm border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-225 text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3.5">Pengguna</th>
              <th className="px-5 py-3.5">NIDN / NIM</th>
              <th className="px-5 py-3.5">Program Studi</th>
              <th className="px-5 py-3.5">Role</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {users.map((item) => {
              const isSelf = item.id === currentAdminId;

              return (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">
                        {item.name.charAt(0).toUpperCase()}
                      </div>

                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">
                          {item.name}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-slate-400">
                              (Anda)
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4 text-slate-600">
                    {item.nidnNim || "—"}
                  </td>

                  <td className="px-5 py-4">
                    <p className="text-slate-700">
                      {item.prodiNama || "—"}
                    </p>
                    {item.angkatan && (
                      <p className="mt-0.5 text-xs text-slate-400">
                        Angkatan {item.angkatan}
                      </p>
                    )}
                  </td>

                  <td className="px-5 py-4">
                    <RoleBadge role={item.role} />
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        item.aktif ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          item.aktif ? "bg-emerald-500" : "bg-red-500"
                        }`}
                      />
                      {item.aktif ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Edit2 size={13} />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleStatus(item)}
                        disabled={isPending || isSelf}
                        title={
                          isSelf
                            ? "Tidak dapat menonaktifkan akun sendiri"
                            : undefined
                        }
                        className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
                          item.aktif
                            ? "border-red-200 text-red-600 hover:bg-red-50"
                            : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        }`}
                      >
                        <Power size={13} />
                        {item.aktif ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-slate-200 px-5 py-3">
        <p className="text-xs text-slate-500">
          Menampilkan {users.length} pengguna
        </p>
      </div>
    </div>
  );
}
