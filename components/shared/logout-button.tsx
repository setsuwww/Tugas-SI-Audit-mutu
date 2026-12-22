"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useFirebase } from "@/components/firebase/firebase-provider";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const router = useRouter();
  const { logout } = useFirebase();

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onPress={() => void handleLogout()}
      className="gap-1.5"
    >
      <LogOut size={15} />
      <span>Keluar</span>
    </Button>
  );
}
