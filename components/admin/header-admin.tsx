"use client";

import { useRouter } from "next/navigation";
import { LogOut, ChevronDown } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { SidebarAdminMobile } from "./sidebar-admin";

type HeaderAdminProps = {
  name: string;
  email: string;
};

export function HeaderAdmin({ name, email }: HeaderAdminProps) {
  const router = useRouter();
  const { logout } = useFirebase();

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <SidebarAdminMobile />

        <div>
          <p className="text-sm font-semibold text-slate-900">Administrator</p>
          <p className="hidden text-xs text-slate-500 sm:block">
            Sistem Informasi Audit Mutu Perkuliahan
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium text-slate-800">{name}</p>
          <p className="text-xs text-slate-500">{email}</p>
        </div>

        <div className="flex size-9 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
          {name.charAt(0).toUpperCase()}
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex items-center gap-2 rounded-sm border border-slate-200 px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <LogOut size={15} />
          <span className="hidden sm:inline">Keluar</span>
          <ChevronDown size={14} className="hidden sm:inline" />
        </button>
      </div>
    </header>
  );
}
