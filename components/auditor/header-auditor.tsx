"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { Button } from "@/components/ui/button";
import { SidebarAuditorMobile } from "./sidebar-auditor";

type HeaderAuditorProps = {
  name: string;
  email: string;
};

export function HeaderAuditor({ name, email }: HeaderAuditorProps) {
  const router = useRouter();
  const { logout } = useFirebase();

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <SidebarAuditorMobile />

        <div>
          <p className="text-sm font-semibold text-slate-900">Auditor</p>
          <p className="hidden text-xs text-slate-500 sm:block">
            Sistem Informasi Audit Mutu Pembelajaran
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

        <Button
          type="button"
          variant="outline"
          size="sm"
          onPress={() => void handleLogout()}
          className="gap-2"
        >
          <LogOut size={15} />
          <span className="hidden sm:inline">Keluar</span>
        </Button>
      </div>
    </header>
  );
}
