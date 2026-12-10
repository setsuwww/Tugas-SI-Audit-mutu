import type { ReactNode } from "react";
import { SidebarAuditor } from "./sidebar-auditor";
import { HeaderAuditor } from "./header-auditor";

type LayoutDashboardAuditorProps = {
  children: ReactNode;
  user: {
    name: string;
    email: string;
  };
};

export function LayoutDashboardAuditor({
  children,
  user,
}: LayoutDashboardAuditorProps) {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="fixed inset-y-0 left-0 z-40 hidden md:block">
        <SidebarAuditor />
      </div>

      <div className="md:pl-72">
        <HeaderAuditor name={user.name} email={user.email} />

        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
