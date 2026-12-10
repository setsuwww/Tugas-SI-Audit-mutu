
import type { ReactNode } from "react";
import { SidebarAdmin } from "./sidebar-admin";
import { HeaderAdmin } from "./header-admin";

type LayoutDashboardAdminProps = {
  children: ReactNode;
  user: {
    name: string;
    email: string;
  };
};

export function LayoutDashboardAdmin({
  children,
  user,
}: LayoutDashboardAdminProps) {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="fixed inset-y-0 left-0 z-40 hidden md:block">
        <SidebarAdmin />
      </div>

      <div className="md:pl-72">
        <HeaderAdmin name={user.name} email={user.email} />

        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
