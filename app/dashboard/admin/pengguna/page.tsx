
import { headers } from "next/headers";
import { desc, eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { prodi, user } from "@/db/schema";

import { UserManagement } from "@/components/admin/pengguna/user-management";

export const instant = false;

export default async function AdminPenggunaPage() {
  const currentSession = await auth.api.getSession({
    headers: await headers(),
  });

  if (!currentSession) return null;

  const [users, prodis] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        nidnNim: user.nidnNim,
        prodiId: user.prodiId,
        prodiNama: prodi.nama,
        angkatan: user.angkatan,
        telepon: user.telepon,
        aktif: user.aktif,
        createdAt: user.createdAt,
      })
      .from(user)
      .leftJoin(prodi, eq(user.prodiId, prodi.id))
      .orderBy(desc(user.createdAt)),

    db
      .select({
        id: prodi.id,
        kode: prodi.kode,
        nama: prodi.nama,
      })
      .from(prodi)
      .orderBy(prodi.nama),
  ]);

  return (
    <UserManagement
      users={users.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      }))}
      prodis={prodis}
      currentAdminId={currentSession.user.id}
    />
  );
}
