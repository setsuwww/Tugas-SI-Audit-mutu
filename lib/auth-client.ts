import type { SessionData, SessionUser } from "./auth";

type AuthResponse<T> = {
  data: T | null;
  error: { message: string } | null;
};

export const authClient = {
  signIn: {
    async email({
      email,
      password,
    }: {
      email: string;
      password: string;
    }): Promise<AuthResponse<{ user: SessionUser }>> {
      const res = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      const body = (await res.json().catch(() => null)) as
        | { user?: SessionUser; error?: string }
        | null;

      if (!res.ok || !body?.user) {
        return {
          data: null,
          error: { message: body?.error || "Email atau password tidak valid." },
        };
      }

      return { data: { user: body.user }, error: null };
    },
  },

  async signOut(): Promise<void> {
    await fetch("/api/auth/sign-out", {
      method: "POST",
      credentials: "include",
    });
  },

  async getSession(): Promise<AuthResponse<SessionData>> {
    const res = await fetch("/api/auth/get-session", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });

    if (!res.ok) {
      return { data: null, error: { message: "Gagal mengambil sesi." } };
    }

    const data = (await res.json().catch(() => null)) as SessionData | null;
    if (!data?.user) {
      return { data: null, error: null };
    }

    return { data, error: null };
  },
};
