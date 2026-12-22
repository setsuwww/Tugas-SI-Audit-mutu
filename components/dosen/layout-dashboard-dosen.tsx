import type { ReactNode } from "react";
import { SidebarDosen } from "./sidebar-dosen";
import { HeaderDosen } from "./header-dosen";

type LayoutDashboardDosenProps = {
  children: ReactNode;
  user: {
    name: string;
    email: string;
    nidn?: string | null;
  };
};

export function LayoutDashboardDosen({
  children,
  user,
}: LayoutDashboardDosenProps) {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="fixed inset-y-0 left-0 z-40 hidden md:block">
        <SidebarDosen />
      </div>

      <div className="md:pl-72">
        <HeaderDosen name={user.name} email={user.email} nidn={user.nidn} />

        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
