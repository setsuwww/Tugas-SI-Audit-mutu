
import "dotenv/config";

import { eq } from "drizzle-orm";

import { auth } from "../lib/auth";
import { db } from "../db";
import { user } from "../db/schema";

const password = process.env.SEED_DEFAULT_PASSWORD ?? "AuditMutu!2026";

const accounts = [
  {
    name: "Administrator",
    email: "admin@example.com",
    role: "admin",
    nidnNim: null,
    angkatan: null,
  },
  {
    name: "Auditor Mutu",
    email: "auditor@example.com",
    role: "auditor",
    nidnNim: "0012345678",
    angkatan: null,
  },
  {
    name: "Dosen Pengampu",
    email: "dosen@example.com",
    role: "dosen",
    nidnNim: "0012345679",
    angkatan: null,
  },
  {
    name: "Mahasiswa",
    email: "mahasiswa@example.com",
    role: "mahasiswa",
    nidnNim: "2024001001",
    angkatan: 2024,
  },
  {
    name: "Pimpinan",
    email: "pimpinan@example.com",
    role: "pimpinan",
    nidnNim: null,
    angkatan: null,
  },
] as const;

async function seedUsers() {
  console.log("🌱 Starting user seeding...\n");

  for (const account of accounts) {
    const existing = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, account.email))
      .limit(1);

    if (existing.length === 0) {
      await auth.api.signUpEmail({
        body: {
          name: account.name,
          email: account.email,
          password,
        },
      });

      console.log(`+ Created: ${account.email}`);
    } else {
      console.log(`~ Exists: ${account.email}`);
    }

    // Sinkronisasi role dan data tambahan.
    await db
      .update(user)
      .set({
        name: account.name,
        role: account.role,
        nidnNim: account.nidnNim,
        angkatan: account.angkatan,
        emailVerified: true,
        aktif: true,
        updatedAt: new Date(),
      })
      .where(eq(user.email, account.email));
  }

  console.log("\n✅ User seeding completed!");
}

seedUsers().catch((error) => {
  console.error("User seeding failed:", error);
  process.exitCode = 1;
});
