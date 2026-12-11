
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Settings,
  ShieldCheck,
  X,
  Menu,
  ChevronRight,
  ClipboardClock,
  ListCheck,
  School,
} from "lucide-react";

const navigation = [
  {
    title: "Menu utama",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard/admin",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "Manajemen data",
    items: [
      {
        label: "Pengguna",
        href: "/dashboard/admin/pengguna",
        icon: Users,
      },
      {
        label: "Program Studi",
        href: "/dashboard/admin/prodi",
        icon: GraduationCap,
      },
      {
        label: "Mata Kuliah",
        href: "/dashboard/admin/mata-kuliah",
        icon: BookOpen,
      },
      {
        label: "Kelas",
        href: "/dashboard/admin/kelas",
        icon: School,
      },
      {
        label: "Periode Akademik",
        href: "/dashboard/admin/periode",
        icon: CalendarDays,
      },
    ],
  },
  {
    title: "Audit mutu",
    items: [
      {
        label: "Audit",
        href: "/dashboard/admin/audit",
        icon: ClipboardCheck,
      },
      {
        label: "Instrumen",
        href: "/dashboard/admin/instrumen",
        icon: ListCheck,
      },
      {
        label: "Standar Mutu",
        href: "/dashboard/admin/standar-mutu",
        icon: ShieldCheck,
      },
      {
        label: "Periode Audit",
        href: "/dashboard/admin/periode-audit",
        icon: ClipboardClock,
      },
    ],
  },
];

type SidebarAdminProps = {
  onClose?: () => void;
};

export function SidebarAdmin({ onClose }: SidebarAdminProps) {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-72 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-6">
        <Link
          href="/dashboard/admin"
          className="flex items-center gap-3"
          onClick={onClose}
        >
          <div className="flex size-9 items-center justify-center rounded-sm bg-slate-900 text-white">
            <ShieldCheck size={19} />
          </div>

          <div>
            <p className="text-sm font-semibold tracking-tight text-slate-900">
              SIPMI
            </p>
            <p className="text-xs text-slate-500">Administration</p>
          </div>
        </Link>

        {onClose && (
          <button
            onClick={onClose}
            className="rounded-sm p-2 text-slate-500 hover:bg-slate-100 md:hidden"
            aria-label="Tutup menu"
          >
            <X size={19} />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-6">
        {navigation.map((group) => (
          <div key={group.title}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.title}
            </p>

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/dashboard/admin"
                    ? pathname === item.href
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm transition-colors ${
                      active
                        ? "bg-slate-900 font-medium text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{item.label}</span>

                    {active && (
                      <ChevronRight
                        size={15}
                        className="ml-auto"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="rounded-sm bg-slate-50 p-3">
          <div className="flex items-center gap-2">
            <Settings size={16} className="text-slate-500" />
            <span className="text-xs font-medium text-slate-700">
              Administrator
            </span>
          </div>
          <p className="mt-1 pl-6 text-xs text-slate-500">
            Panel pengelolaan sistem
          </p>
        </div>
      </div>
    </aside>
  );
}

export function SidebarAdminMobile() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-sm border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        aria-label="Buka menu"
      >
        <Menu size={19} />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            className="absolute inset-0 bg-slate-950/30"
            onClick={() => setOpen(false)}
            aria-label="Tutup menu"
          />

          <div className="absolute inset-y-0 left-0">
            <SidebarAdmin onClose={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
