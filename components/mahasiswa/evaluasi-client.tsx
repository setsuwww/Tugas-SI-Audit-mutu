"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BookOpen, CheckCircle2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitEvaluasiAction } from "@/app/dashboard/mahasiswa/action";

export type MahasiswaKelasItem = {
  id: string;
  kodeMK: string;
  namaMK: string;
  namaKelas: string;
  sks: number;
  jadwal: string;
  dosenNama: string;
  prodiNama: string;
  evaluasi: {
    skorMateri: number;
    skorPenyampaian: number;
    skorKetepatanWaktu: number;
    skorRata: number;
    komentar: string;
    createdAt: string;
  } | null;
};

function ScorePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-slate-600">{label}</Label>
      <div className="flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`flex size-8 items-center justify-center rounded-sm border text-xs font-semibold transition-colors ${
              value === n
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export function MahasiswaEvaluasiClient({
  kelasList,
}: {
  kelasList: MahasiswaKelasItem[];
}) {
  const [activeKelasId, setActiveKelasId] = useState<string | null>(null);
  const [skorMateri, setSkorMateri] = useState(5);
  const [skorPenyampaian, setSkorPenyampaian] = useState(5);
  const [skorKetepatanWaktu, setSkorKetepatanWaktu] = useState(5);
  const [komentar, setKomentar] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(kelasId: string) {
    setIsSubmitting(true);
    try {
      const res = await submitEvaluasiAction({
        kelasId,
        skorMateri,
        skorPenyampaian,
        skorKetepatanWaktu,
        komentar,
      });
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setActiveKelasId(null);
      setKomentar("");
      setSkorMateri(5);
      setSkorPenyampaian(5);
      setSkorKetepatanWaktu(5);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {kelasList.map((k) => {
        const isOpen = activeKelasId === k.id;
        return (
          <div
            key={k.id}
            className="flex flex-col justify-between rounded-sm border border-slate-200 bg-white p-5"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-slate-100 text-slate-700">
                    <BookOpen size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {k.kodeMK} • Kelas {k.namaKelas} • {k.sks} SKS
                    </p>
                    <h3 className="text-base font-semibold text-slate-900">
                      {k.namaMK}
                    </h3>
                  </div>
                </div>

                {k.evaluasi ? (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 size={13} />
                    Terevaluasi
                  </span>
                ) : (
                  <span className="rounded-sm border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                    Belum Diisi
                  </span>
                )}
              </div>

              <div className="space-y-1 text-xs text-slate-600">
                <p>Dosen: {k.dosenNama}</p>
                <p>Jadwal: {k.jadwal}</p>
                <p>Program Studi: {k.prodiNama}</p>
              </div>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              {k.evaluasi ? (
                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <Star size={14} className="fill-amber-400 text-amber-400" />
                    <span>Skor Rata-rata: {k.evaluasi.skorRata} / 5</span>
                  </div>
                  <p>
                    Materi: {k.evaluasi.skorMateri} • Penyampaian:{" "}
                    {k.evaluasi.skorPenyampaian} • Ketepatan Waktu:{" "}
                    {k.evaluasi.skorKetepatanWaktu}
                  </p>
                  {k.evaluasi.komentar && (
                    <p className="italic text-slate-500">
                      &ldquo;{k.evaluasi.komentar}&rdquo;
                    </p>
                  )}
                </div>
              ) : isOpen ? (
                <div className="space-y-4">
                  <ScorePicker
                    label="Kualitas Materi Pembelajaran (1–5)"
                    value={skorMateri}
                    onChange={setSkorMateri}
                  />
                  <ScorePicker
                    label="Kejelasan Penyampaian Dosen (1–5)"
                    value={skorPenyampaian}
                    onChange={setSkorPenyampaian}
                  />
                  <ScorePicker
                    label="Ketepatan Waktu & Kedisiplinan (1–5)"
                    value={skorKetepatanWaktu}
                    onChange={setSkorKetepatanWaktu}
                  />
                  <div className="space-y-1.5">
                    <Label htmlFor={`komentar-${k.id}`} className="text-xs text-slate-600">
                      Saran / Komentar (opsional)
                    </Label>
                    <Textarea
                      id={`komentar-${k.id}`}
                      rows={3}
                      value={komentar}
                      onChange={(e) => setKomentar(e.target.value)}
                      placeholder="Tuliskan umpan balik untuk peningkatan mutu pembelajaran..."
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      isDisabled={isSubmitting}
                      onPress={() => void handleSubmit(k.id)}
                    >
                      {isSubmitting ? "Menyimpan..." : "Kirim Evaluasi"}
                    </Button>
                    <Button
                      variant="outline"
                      isDisabled={isSubmitting}
                      onPress={() => setActiveKelasId(null)}
                    >
                      Batal
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="w-full"
                  onPress={() => setActiveKelasId(k.id)}
                >
                  Isi Evaluasi Pembelajaran
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
