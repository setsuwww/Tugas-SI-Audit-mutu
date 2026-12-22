"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ArrowUpRight,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import {
  listAudits,
  listKelas,
  listProdi,
  listUsers,
} from "@/lib/firestore-service";
import { FirestoreSyncCard } from "@/components/admin/firestore-sync-card";

const managementMenus = [
  {
    title: "Manajemen Pengguna",
    description:
      "Kelola peran dan status aktif akun administrator, auditor, dosen, mahasiswa, dan pimpinan.",
    href: "/dashboard/admin/pengguna",
    icon: Users,
  },
  {
    title: "Program Studi",
    description: "Atur data program studi yang terdaftar dalam Cloud Firestore.",
    href: "/dashboard/admin/prodi",
    icon: GraduationCap,
  },
  {
    title: "Mata Kuliah & Kelas",
    description: "Kelola mata kuliah, kelas perkuliahan, dosen pengampu, dan peserta.",
    href: "/dashboard/admin/kelas",
    icon: BookOpen,
  },
  {
    title: "Periode Akademik",
    description: "Atur tahun akademik dan semester aktif perkuliahan.",
    href: "/dashboard/admin/periode",
    icon: CalendarDays,
  },
  {
    title: "Manajemen Audit",
    description: "Pantau dan jadwalkan pelaksanaan audit mutu perkuliahan.",
    href: "/dashboard/admin/audit",
    icon: ClipboardCheck,
  },
];

export default function AdminDashboardPage() {
  const { authReady, user } = useFirebase();
  const [counts, setCounts] = useState({
    users: 0,
    prodi: 0,
    kelas: 0,
    activeAudits: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    try {
      const [u, p, k, a] = await Promise.all([
        listUsers(false),
        listProdi(),
        listKelas(),
        listAudits(),
      ]);
      setCounts({
        users: u.length,
        prodi: p.length,
        kelas: k.length,
        activeAudits: a.filter(
          (item) => item.status === "berjalan" || item.status === "dijadwalkan",
        ).length,
      });
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    const t = setTimeout(() => { void loadStats(); }, 0);
    return () => clearTimeout(t);
  }, [loadStats]);

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Dashboard / Overview
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard Administrator
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Panel administrasi SIPMI berbasis Firebase Authentication dan Cloud
            Firestore. Kelola pengguna, data akademik, dan pelaksanaan audit.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-sm border border-slate-200 bg-white px-3 py-2">
          <ShieldCheck size={16} className="text-slate-600" />
          <span className="text-xs font-medium text-slate-600">
            Administrator
          </span>
        </div>
      </section>

      <FirestoreSyncCard onSynced={() => void loadStats()} />

      <section>
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Ringkasan Sistem
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Statistik langsung dari Cloud Firestore.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Total Pengguna",
              value: loading ? "…" : String(counts.users),
              description: "Seluruh akun terdaftar",
              icon: Users,
            },
            {
              label: "Program Studi",
              value: loading ? "…" : String(counts.prodi),
              description: "Program studi terdaftar",
              icon: GraduationCap,
            },
            {
              label: "Kelas Perkuliahan",
              value: loading ? "…" : String(counts.kelas),
              description: "Kelas yang tersedia",
              icon: BookOpen,
            },
            {
              label: "Audit Berlangsung",
              value: loading ? "…" : String(counts.activeAudits),
              description: "Audit dijadwalkan & berjalan",
              icon: ClipboardCheck,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-sm border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-600">
                    {item.label}
                  </p>
                  <div className="flex size-9 items-center justify-center rounded-sm bg-slate-100 text-slate-600">
                    <Icon size={18} />
                  </div>
                </div>
                <p className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">
                  {item.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Manajemen Sistem
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Akses fitur pengelolaan administrasi.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {managementMenus.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.href}
                className="group flex items-start gap-4 rounded-sm border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <div className="flex size-11 shrink-0 items-center justify-center rounded-sm bg-slate-100 text-slate-700">
                  <Icon size={20} strokeWidth={1.8} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <ArrowUpRight
                      size={17}
                      className="shrink-0 text-slate-400 transition-colors group-hover:text-slate-900"
                    />
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="rounded-sm border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-slate-100 text-slate-700">
            <Settings2 size={19} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Informasi Administrasi
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              Semua pengguna baru dari Firebase Authentication otomatis masuk
              sebagai Mahasiswa. Ubah peran (Auditor, Dosen, Pimpinan, atau
              Administrator) melalui menu Manajemen Pengguna.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
