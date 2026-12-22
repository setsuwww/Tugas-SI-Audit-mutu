"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { useFirebase } from "@/components/firebase/firebase-provider";
import { DASHBOARD_BY_ROLE } from "@/lib/sipmi-types";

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
  password: z.string().min(6, "Password minimal 6 karakter."),
});

type LoginValues = z.infer<typeof loginSchema>;

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code)
      : "";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Email atau password tidak valid.";
  }
  if (code === "auth/email-already-in-use") {
    return "Email sudah terdaftar. Silakan masuk.";
  }
  if (code === "auth/operation-not-allowed") {
    return "Login Email/Password belum diaktifkan di Firebase Console. Aktifkan di Authentication → Sign-in method, atau gunakan Login Google.";
  }
  if (code === "auth/too-many-requests") {
    return "Terlalu banyak percobaan login. Silakan coba beberapa saat lagi.";
  }
  if (code === "auth/popup-closed-by-user") {
    return "Login Google dibatalkan.";
  }
  return error instanceof Error ? error.message : "Terjadi kesalahan autentikasi.";
}

export default function LoginPage() {
  const router = useRouter();
  const {
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    refreshProfile,
  } = useFirebase();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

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
    setInfoMessage("");

    try {
      if (mode === "register") {
        if (name.trim().length < 2) {
          setLoginError("Nama lengkap minimal 2 karakter.");
          return;
        }
        await registerWithEmail(name.trim(), values.email, values.password);
        toast.success("Akun dibuat. Silakan cek email untuk verifikasi.");
        setInfoMessage(
          "Pendaftaran berhasil. Tautan verifikasi sudah dikirim ke email Anda.",
        );
        router.replace("/dashboard/mahasiswa");
        return;
      }

      const loggedUser = await signInWithEmail(values.email, values.password);
      if (!loggedUser.emailVerified) {
        router.replace("/dashboard/mahasiswa");
        return;
      }

      const prof = await refreshProfile();
      if (!prof) {
        setLoginError("Profil pengguna gagal dimuat dari Firestore.");
        return;
      }
      if (!prof.aktif) {
        router.replace(DASHBOARD_BY_ROLE[prof.role] ?? "/dashboard/mahasiswa");
        return;
      }
      router.replace(DASHBOARD_BY_ROLE[prof.role] ?? "/dashboard/mahasiswa");
    } catch (error) {
      setLoginError(mapFirebaseAuthError(error));
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setIsGoogleLoading(true);
    setLoginError("");
    setInfoMessage("");
    try {
      await signInWithGoogle();
      const prof = await refreshProfile();
      if (!prof) {
        setLoginError("Profil pengguna gagal dimuat dari Firestore.");
        return;
      }
      router.replace(DASHBOARD_BY_ROLE[prof.role] ?? "/dashboard/mahasiswa");
    } catch (error) {
      setLoginError(mapFirebaseAuthError(error));
    } finally {
      setIsGoogleLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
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

        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="space-y-1 pb-5">
            <CardTitle className="text-xl font-semibold tracking-tight">
              {mode === "login" ? "Selamat datang" : "Daftar akun baru"}
            </CardTitle>

            <CardDescription>
              {mode === "login"
                ? "Masuk menggunakan Firebase Authentication untuk melanjutkan."
                : "Akun baru terdaftar sebagai Mahasiswa dan memerlukan verifikasi email."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              isDisabled={isGoogleLoading || isLoading}
              onPress={() => void handleGoogleLogin()}
            >
              {isGoogleLoading ? "Menghubungkan Google..." : "Masuk dengan Google"}
            </Button>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-xs text-slate-400">atau email</span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {mode === "register" && (
                <div className="space-y-2">
                  <Label htmlFor="name">Nama Lengkap</Label>
                  <Input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama lengkap sesuai identitas"
                    disabled={isLoading}
                  />
                </div>
              )}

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
                  <p className="text-sm text-destructive">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Minimal 6 karakter"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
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
                      showPassword ? "Sembunyikan password" : "Tampilkan password"
                    }
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-sm text-destructive">
                    {errors.password.message}
                  </p>
                )}
              </div>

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

              <Button type="submit" className="w-full" isDisabled={isLoading || isGoogleLoading}>
                {isLoading
                  ? "Memproses..."
                  : mode === "login"
                    ? "Masuk"
                    : "Daftar Akun"}
              </Button>
            </form>

            <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
              {mode === "login" ? (
                <>
                  Belum memiliki akun?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setLoginError("");
                      setInfoMessage("");
                    }}
                    className="font-medium text-slate-900 underline underline-offset-2"
                  >
                    Daftar sebagai Mahasiswa
                  </button>
                </>
              ) : (
                <>
                  Sudah punya akun?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setLoginError("");
                      setInfoMessage("");
                    }}
                    className="font-medium text-slate-900 underline underline-offset-2"
                  >
                    Masuk di sini
                  </button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-400">
          © 2026 SIPMI Perkuliahan.
          <br />
          Firebase Authentication & Cloud Firestore.
        </p>
      </div>
    </main>
  );
}
