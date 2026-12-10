"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";

import { authClient } from "@/lib/auth-client";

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

export default function LoginPage() {
  const router = useRouter();

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const {
    register,
    handleSubmit,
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

    try {
      const { data, error } = await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      if (error) {
        setLoginError(error.message || "Email atau password tidak valid.");
        return;
      }

      // Ambil role berdasarkan session terbaru dari server.
      const session = await authClient.getSession();

      if (session.error || !session.data?.user) {
        setLoginError("Gagal mengambil informasi akun.");
        return;
      }

      const role = session.data.user.role;

      const dashboardRoutes: Record<string, string> = {
        admin: "/dashboard/admin",
        auditor: "/dashboard/auditor",
        dosen: "/dashboard/dosen",
        mahasiswa: "/dashboard/mahasiswa",
        pimpinan: "/dashboard/pimpinan",
      };

      router.replace(dashboardRoutes[role] ?? "/login");
      router.refresh();
    } catch {
      setLoginError("Terjadi kesalahan. Silakan coba kembali.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-105 space-y-8">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-slate-900 text-white">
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
          <CardHeader className="space-y-1 pb-6">
            <CardTitle className="text-xl font-semibold tracking-tight">
              Selamat datang
            </CardTitle>

            <CardDescription>
              Masuk menggunakan akun institusi Anda untuk melanjutkan.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>

                <Input
                  id="email"
                  type="email"
                  placeholder="nama@universitas.ac.id"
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
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>

                  <Link
                    href="/forgot-password"
                    className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
                  >
                    Lupa password?
                  </Link>
                </div>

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

              {/* Login Error */}
              {loginError && (
                <div
                  role="alert"
                  className="rounded-sm border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-600"
                >
                  {loginError}
                </div>
              )}

              {/* Submit */}
              <Button type="submit" className="w-full" isDisabled={isLoading}>
                {isLoading ? "Memproses..." : "Masuk"}
              </Button>
            </form>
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
