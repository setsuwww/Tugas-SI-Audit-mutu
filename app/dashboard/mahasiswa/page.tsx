"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader, Star } from "lucide-react";

import { useFirebase } from "@/components/firebase/firebase-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  listEvaluasi,
  listKelas,
  listPendaftaran,
  submitEvaluasiOnce,
  where,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  type EvaluasiMahasiswaDoc,
  type KelasDoc,
} from "@/lib/sipmi-types";

export default function MahasiswaDashboardPage() {
  const { user, profile } = useFirebase();
  const [kelasList, setKelasList] = useState<KelasDoc[]>([]);
  const [evaluasiList, setEvaluasiList] = useState<EvaluasiMahasiswaDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKelasId, setBusyKelasId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        skorMateri: number;
        skorPenyampaian: number;
        skorKetepatanWaktu: number;
        komentar: string;
      }
    >
  >({});

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const isAdmin = profile.role === "admin";
      const [daftar, allKelas, ev] = await Promise.all([
        listPendaftaran(
          isAdmin ? [] : [where("mahasiswaId", "==", user.uid)],
        ),
        listKelas([]),
        listEvaluasi(isAdmin ? [] : [where("mahasiswaId", "==", user.uid)]),
      ]);
      const enrolledIds = new Set(daftar.map((p) => p.kelasId));
      setKelasList(
        isAdmin ? allKelas : allKelas.filter((k) => enrolledIds.has(k.id)),
      );
      setEvaluasiList(ev);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat kelas mahasiswa.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleSubmit(kelasId: string) {
    if (!user || !profile) return;
    const d = drafts[kelasId] ?? {
      skorMateri: 5,
      skorPenyampaian: 5,
      skorKetepatanWaktu: 5,
      komentar: "",
    };
    setBusyKelasId(kelasId);
    try {
      await submitEvaluasiOnce({
        kelasId,
        mahasiswaId: user.uid,
        mahasiswaNama: profile.name,
        skorMateri: d.skorMateri,
        skorPenyampaian: d.skorPenyampaian,
        skorKetepatanWaktu: d.skorKetepatanWaktu,
        komentar: d.komentar,
      });
      toast.success("Terima kasih! Evaluasi pembelajaran berhasil disimpan.");
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan evaluasi.",
      );
    } finally {
      setBusyKelasId(null);
    }
  }

  const selesaiCount = kelasList.filter((k) =>
    evaluasiList.some((e) => e.kelasId === k.id),
  ).length;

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
            {loading ? "…" : kelasList.length}
          </p>
        </div>
        <div className="rounded-sm border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Sudah Dievaluasi</p>
          <p className="mt-3 text-2xl font-semibold text-emerald-700">
            {loading ? "…" : selesaiCount}
          </p>
        </div>
        <div className="rounded-sm border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">
            Menunggu Evaluasi
          </p>
          <p className="mt-3 text-2xl font-semibold text-amber-700">
            {loading ? "…" : Math.max(0, kelasList.length - selesaiCount)}
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Daftar Kelas Anda
        </h2>
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-sm border border-slate-200 bg-white p-8 text-sm text-slate-500">
            <Loader className="size-4 animate-spin text-slate-600" />
            Memuat kelas…
          </div>
        ) : kelasList.length === 0 ? (
          <div className="rounded-sm border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada kelas yang terdaftar pada akun Anda. Hubungi Administrator
            untuk pendaftaran peserta kelas.
          </div>
        ) : (
          <div className="space-y-4">
            {kelasList.map((k) => {
              const ev = evaluasiList.find((e) => e.kelasId === k.id);
              const d = drafts[k.id] ?? {
                skorMateri: 5,
                skorPenyampaian: 5,
                skorKetepatanWaktu: 5,
                komentar: "",
              };

              return (
                <article
                  key={k.id}
                  className="rounded-sm border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {k.kodeMK} · Kelas {k.namaKelas} · {k.sks} SKS
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-slate-900">
                        {k.namaMK}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Dosen: {k.dosenNama} · {k.jadwal ?? "—"}
                      </p>
                    </div>
                    {ev ? (
                      <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 size={13} />
                        Sudah Dievaluasi ({ev.skorRata}/5)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-sm border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                        <Star size={13} />
                        Menunggu Evaluasi
                      </span>
                    )}
                  </div>

                  {ev ? (
                    <div className="mt-4 rounded-sm bg-slate-50 p-3 text-xs text-slate-600">
                      <p>
                        Materi: <strong>{ev.skorMateri}</strong> · Penyampaian:{" "}
                        <strong>{ev.skorPenyampaian}</strong> · Ketepatan Waktu:{" "}
                        <strong>{ev.skorKetepatanWaktu}</strong> · Diisi pada{" "}
                        {formatTanggalId(ev.createdAt)}
                      </p>
                      {ev.komentar && (
                        <p className="mt-1 italic">&ldquo;{ev.komentar}&rdquo;</p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        {(
                          [
                            ["skorMateri", "Kualitas Materi (1-5)"],
                            ["skorPenyampaian", "Penyampaian Dosen (1-5)"],
                            ["skorKetepatanWaktu", "Ketepatan Waktu (1-5)"],
                          ] as const
                        ).map(([field, label]) => (
                          <div key={field}>
                            <Label>{label}</Label>
                            <Select
                              aria-label={label}
                              className="mt-1 w-full"
                              selectedKey={String(d[field])}
                              onSelectionChange={(key) => {
                                if (key == null) return;
                                setDrafts((p) => ({
                                  ...p,
                                  [k.id]: {
                                    ...d,
                                    [field]: Number(String(key)),
                                  },
                                }));
                              }}
                            >
                              <SelectTrigger
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {[5, 4, 3, 2, 1].map((n) => (
                                  <SelectItem key={n} id={String(n)}>
                                    {String(n)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ))}
                      </div>
                      <div>
                        <Label>Komentar / Masukan (opsional)</Label>
                        <textarea
                          rows={2}
                          value={d.komentar}
                          onChange={(e) =>
                            setDrafts((p) => ({
                              ...p,
                              [k.id]: { ...d, komentar: e.target.value },
                            }))
                          }
                          placeholder="Saran untuk peningkatan mutu pembelajaran..."
                          className="mt-1 w-full rounded-sm border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          isDisabled={busyKelasId === k.id}
                          onPress={() => void handleSubmit(k.id)}
                          className="gap-1.5"
                        >
                          {busyKelasId === k.id && (
                            <Loader className="size-3.5 animate-spin" />
                          )}
                          {busyKelasId === k.id
                            ? "Mengirim…"
                            : "Kirim Evaluasi"}
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
