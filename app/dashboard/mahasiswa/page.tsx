import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getLocalStore } from "@/lib/local-store";
import {
  MahasiswaEvaluasiClient,
  type MahasiswaKelasItem,
} from "@/components/mahasiswa/evaluasi-client";

export const instant = false;

export default async function MahasiswaDashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login");

  const store = getLocalStore();
  const enrolledIds = new Set(
    store.pendaftaran
      .filter((p) => p.mahasiswaId === session.user.id)
      .map((p) => p.kelasId),
  );

  const kelasList: MahasiswaKelasItem[] = store.kelas
    .filter((k) => enrolledIds.has(k.id))
    .map((k) => {
      const ev = store.evaluasi.find(
        (e) => e.kelasId === k.id && e.mahasiswaId === session.user.id,
      );
      return {
        id: k.id,
        kodeMK: k.kodeMK,
        namaMK: k.namaMK,
        namaKelas: k.namaKelas,
        sks: k.sks,
        jadwal: k.jadwal,
        dosenNama: k.dosenNama,
        prodiNama: k.prodiNama,
        evaluasi: ev
          ? {
              skorMateri: ev.skorMateri,
              skorPenyampaian: ev.skorPenyampaian,
              skorKetepatanWaktu: ev.skorKetepatanWaktu,
              skorRata: ev.skorRata,
              komentar: ev.komentar,
              createdAt: ev.createdAt,
            }
          : null,
      };
    });

  const selesaiCount = kelasList.filter((k) => k.evaluasi !== null).length;

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-medium text-slate-500">
          Dashboard / Mahasiswa
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Evaluasi Pembelajaran
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          Pilih kelas yang Anda ikuti semester ini dan berikan penilaian mutu
          pembelajaran (1 kali pengisian per kelas).
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-sm border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Kelas Terdaftar</p>
          <p className="mt-3 text-2xl font-semibold text-slate-900">
            {kelasList.length}
          </p>
        </div>
        <div className="rounded-sm border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Sudah Dievaluasi</p>
          <p className="mt-3 text-2xl font-semibold text-emerald-700">
            {selesaiCount}
          </p>
        </div>
        <div className="rounded-sm border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Menunggu Evaluasi</p>
          <p className="mt-3 text-2xl font-semibold text-amber-700">
            {Math.max(0, kelasList.length - selesaiCount)}
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Daftar Kelas Anda
        </h2>
        {kelasList.length === 0 ? (
          <div className="rounded-sm border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada kelas yang terdaftar pada akun Anda.
          </div>
        ) : (
          <MahasiswaEvaluasiClient kelasList={kelasList} />
        )}
      </section>
    </div>
  );
}
