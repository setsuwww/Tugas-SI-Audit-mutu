
"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  UserPlus,
  Users,
  UserCheck,
  UserX,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { toggleUserStatusAction } from "@/app/dashboard/admin/pengguna/action";

import { UserTable } from "./user-table";
import { UserFormDialog } from "./user-form-dialog";

import {
  roleLabels,
  type ManagedUser,
  type ProdiOption,
} from "./types";

type UserManagementProps = {
  users: ManagedUser[];
  prodis: ProdiOption[];
  currentAdminId: string;
};

export function UserManagement({
  users,
  prodis,
  currentAdminId,
}: UserManagementProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);
  const [feedback, setFeedback] = useState("");

  const activeUsers = users.filter((item) => item.aktif).length;
  const inactiveUsers = users.length - activeUsers;
  const adminUsers = users.filter((item) => item.role === "admin").length;

  const filteredUsers = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return users.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.name.toLowerCase().includes(keyword) ||
        item.email.toLowerCase().includes(keyword) ||
        (item.nidnNim ?? "").toLowerCase().includes(keyword);

      const matchesRole =
        roleFilter === "all" || item.role === roleFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "aktif" && item.aktif) ||
        (statusFilter === "nonaktif" && !item.aktif);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  function openCreateDialog() {
    setSelectedUser(null);
    setDialogOpen(true);
  }

  function openEditDialog(item: ManagedUser) {
    setSelectedUser(item);
    setDialogOpen(true);
  }

  function handleToggleStatus(item: ManagedUser) {
    const nextStatus = !item.aktif;

    const confirmed = window.confirm(
      nextStatus
        ? `Aktifkan kembali akun ${item.name}?`
        : `Nonaktifkan akun ${item.name}? Pengguna akan dikeluarkan dari semua sesi login.`,
    );

    if (!confirmed) return;

    setFeedback("");

    startTransition(async () => {
      const result = await toggleUserStatusAction(item.id, nextStatus);

      setFeedback(result.message);

      if (result.success) {
        router.refresh();
      }
    });
  }

  const summaryCards = [
    {
      label: "Total Pengguna",
      value: users.length,
      icon: Users,
      description: "Seluruh akun terdaftar",
    },
    {
      label: "Akun Aktif",
      value: activeUsers,
      icon: UserCheck,
      description: "Dapat mengakses sistem",
    },
    {
      label: "Akun Nonaktif",
      value: inactiveUsers,
      icon: UserX,
      description: "Akses sedang dinonaktifkan",
    },
    {
      label: "Administrator",
      value: adminUsers,
      icon: ShieldCheck,
      description: "Memiliki akses admin",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Manajemen Pengguna
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Kelola akun dan hak akses seluruh pengguna sistem.
          </p>
        </div>

        <Button onClick={openCreateDialog}>
          <UserPlus className="mr-2 size-4" />
          Tambah Pengguna
        </Button>
      </section>

      {/* Feedback */}
      {feedback && (
        <div
          role="status"
          className="rounded-sm border bg-card px-4 py-3 text-sm text-muted-foreground"
        >
          {feedback}
        </div>
      )}

      {/* Summary */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <Card key={card.label}>
              <CardContent className="px-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">
                    {card.label}
                  </p>

                  <div className="flex size-9 items-center justify-center rounded-sm bg-muted text-muted-foreground">
                    <Icon className="size-4" />
                  </div>
                </div>

                <p className="mt-4 text-2xl font-semibold tracking-tight">
                  {card.value}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  {card.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* User list */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold">
            Daftar Pengguna
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Cari dan kelola informasi akun yang terdaftar.
          </p>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 lg:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, atau NIDN/NIM..."
                className="pl-9"
              />
            </div>

            <Select
              selectedKey={roleFilter}
              onSelectionChange={(key) => {
                if (key !== null) setRoleFilter(String(key));
              }}
              className="w-full lg:w-45"
            >
              <SelectTrigger>
                <SelectValue>
                  {({ selectedText }) => selectedText || "Semua role"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                <SelectItem id="all">Semua role</SelectItem>

                {Object.entries(roleLabels).map(([value, label]) => (
                  <SelectItem key={value} id={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              selectedKey={statusFilter}
              onSelectionChange={(key) => {
                if (key !== null) setStatusFilter(String(key));
              }}
              className="w-full lg:w-45"
            >
              <SelectTrigger>
                <SelectValue>
                  {({ selectedText }) => selectedText || "Semua status"}
                </SelectValue>
              </SelectTrigger>

              <SelectContent>
                <SelectItem id="all">Semua status</SelectItem>
                <SelectItem id="aktif">Aktif</SelectItem>
                <SelectItem id="nonaktif">Nonaktif</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Table */}
        <UserTable
          users={filteredUsers}
          currentAdminId={currentAdminId}
          isPending={isPending}
          onEdit={openEditDialog}
          onToggleStatus={handleToggleStatus}
        />

        <div className="flex flex-col justify-between gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            Menampilkan {filteredUsers.length} dari {users.length} pengguna.
          </p>

          {(search || roleFilter !== "all" || statusFilter !== "all") && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setRoleFilter("all");
                setStatusFilter("all");
              }}
              className="h-8 w-fit px-2"
            >
              Reset filter
            </Button>
          )}
        </div>
      </section>

      {/* Form Dialog */}
      <UserFormDialog
        key={`${dialogOpen}-${selectedUser?.id ?? "new"}`}
        open={dialogOpen}
        user={selectedUser}
        prodis={prodis}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}
