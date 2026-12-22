"use client";

import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  async function handleLogout() {
    await authClient.signOut();
    window.location.assign("/login");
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
