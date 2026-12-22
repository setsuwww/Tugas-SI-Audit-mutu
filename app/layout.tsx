import type { Metadata } from "next";
import { Geist, Geist_Mono, DM_Sans } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { FirebaseProvider } from "@/components/firebase/firebase-provider";

const dmSans = DM_Sans({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SIPMI — Sistem Informasi Penjaminan Mutu Internal",
  description: "Sistem Informasi Penjaminan Mutu Internal dan Audit Mutu Pembelajaran.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans", dmSans.variable)}
    >

      <body className="min-h-full flex flex-col">
        <FirebaseProvider>
          <Toaster position="top-right" richColors closeButton />
          {children}
        </FirebaseProvider>
      </body>
    </html>
  );
}
