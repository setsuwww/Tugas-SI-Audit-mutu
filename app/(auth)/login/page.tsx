"use client";

import { useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { useFirebase } from "@/components/firebase/firebase-provider";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const loginSchema = z.object({
  email: z.string().email("Masukkan email yang valid."),
  password: z.string().min(1, "Password wajib diisi."),
});

type LoginValues = z.infer<typeof loginSchema>;

const dashboardRoutes: Record<string, string> = {
  admin: "/dashboard/admin",
  auditor: "/dashboard/auditor",
  dosen: "/dashboard/dosen",
  mahasiswa: "/dashboard/mahasiswa",
  pimpinan: "/dashboard/pimpinan",
};

const seededAccounts = [
  { label: "Admin", email: "admin@sipmi.com", role: "Administrator" },
  { label: "Auditor", email: "auditor@sipmi.com", role: "Auditor" },
  { label: "Dosen 1", email: "dosen1@sipmi.com", role: "Dr. Hendra" },
  { label: "Dosen 2", email: "dosen2@sipmi.com", role: "Dr. Dewi" },
  { label: "Mahasiswa 1", email: "mahasiswa1@sipmi.com", role: "Nadia" },
  { label: "Mahasiswa 2", email: "mahasiswa2@sipmi.com", role: "Rizky" },
  { label: "Pimpinan", email: "pimpinan@sipmi.com", role: "Prof. Ahmad" },
];

export default function LoginPage() {
  const { user: firebaseUser, signInWithGoogle, signOutGoogle } = useFirebase();

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginValues) {
    setIsLoading(true);
    setLoginError("");
    setInfoMessage("");

    try {
      const { data, error } = await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      if (error || !data?.user) {
        setLoginError(error?.message || "Email atau password tidak valid.");
        setIsLoading(false);
        return;
      }

      const role = data.user.role ?? "";
      const target = dashboardRoutes[role] ?? "/login";

      // Navigasi penuh agar browser selalu mengirim cookie sesi terbaru
      window.location.assign(target);
    } catch {
      setLoginError("Terjadi kesalahan. Silakan coba kembali.");
      setIsLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setIsGoogleLoading(true);
    setLoginError("");
    setInfoMessage("");
    try {
      const loggedUser = await signInWithGoogle();
      if (loggedUser) {
        setInfoMessage(
          `Akun Google terhubung (${loggedUser.email}). Profil tersinkron ke Firestore.`,
        );
      }
    } catch {
      setLoginError("Gagal masuk dengan Google. Pastikan popup tidak diblokir.");
    } finally {
      setIsGoogleLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-sm bg-slate-900 text-white">
            <ShieldCheck className="size-6" />
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            SIPMI
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Sistem Informasi Penjaminan Mutu Internal.
          </p>
        </div>

        {/* Login Card */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="space-y-1 pb-5">
            <CardTitle className="text-xl font-semibold tracking-tight">
              Selamat datang
            </CardTitle>

            <CardDescription>
              Masuk menggunakan akun institusi Anda untuk melanjutkan.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>

                <Input
                  id="email"
                  type="email"
                  placeholder="nama@sipmi.com"
                  autoComplete="email"
                  disabled={isLoading}
                  aria-invalid={!!errors.email}
                  {...register("email")}
                />

                {errors.email && (
                  <p className="text-sm text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>

                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                    disabled={isLoading}
                    aria-invalid={!!errors.password}
                    className="pr-10"
                    {...register("password")}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700"
                    aria-label={
                      showPassword
                        ? "Sembunyikan password"
                        : "Tampilkan password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>

                {errors.password && (
                  <p className="text-sm text-destructive">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Error & Info */}
              {loginError && (
                <div
                  role="alert"
                  className="rounded-sm border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-600"
                >
                  {loginError}
                </div>
              )}

              {infoMessage && (
                <div className="rounded-sm border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
                  {infoMessage}
                </div>
              )}

              {/* Submit */}
              <Button type="submit" className="w-full" isDisabled={isLoading}>
                {isLoading ? "Memproses..." : "Masuk"}
              </Button>
            </form>

            {/* Google Auth (Firestore Sync) */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              {firebaseUser ? (
                <div className="flex items-center justify-between gap-2 rounded-sm border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span className="truncate">
                    Google: <span className="font-medium">{firebaseUser.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void signOutGoogle()}
                    className="shrink-0 font-medium text-red-600 hover:text-red-700"
                  >
                    Putuskan
                  </button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  isDisabled={isGoogleLoading}
                  onPress={() => void handleGoogleLogin()}
                >
                  {isGoogleLoading
                    ? "Menghubungkan Google..."
                    : "Hubungkan Akun Google (Firestore)"}
                </Button>
              )}
            </div>

            {/* 7 Quick Fill Seeded Accounts */}
            <div className="border-t border-slate-100 pt-4">
              <p className="mb-2.5 text-xs font-medium text-slate-500">
                7 Akun Uji Coba (password:{" "}
                <span className="font-mono text-slate-700">sipmi123456</span>)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {seededAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setValue("email", acc.email, { shouldValidate: true });
                      setValue("password", "sipmi123456", {
                        shouldValidate: true,
                      });
                      setLoginError("");
                      setInfoMessage("");
                    }}
                    className="flex flex-col items-start rounded-sm border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-100"
                  >
                    <span className="text-xs font-semibold text-slate-800">
                      {acc.label}
                    </span>
                    <span className="truncate text-[11px] text-slate-500">
                      {acc.email}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-slate-400">
          © 2026 SIPMI Perkuliahan.
          <br />
          Sistem Informasi Penjaminan Mutu Internal.
        </p>
      </div>
    </main>
  );
}
