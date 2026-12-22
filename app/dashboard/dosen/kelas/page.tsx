"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BookOpen, ExternalLink, Plus, Trash2 } from "lucide-react";

import { useFirebase } from "@/components/firebase/firebase-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createBukti,
  deleteBukti,
  listBukti,
  listKelas,
  where,
} from "@/lib/firestore-service";
import {
  formatTanggalId,
  TIPE_BUKTI_LABELS,
  type BuktiDoc,
  type KelasDoc,
  type TipeBukti,
} from "@/lib/sipmi-types";

export default function DosenKelasPage() {
  const { user, profile } = useFirebase();
  const [kelasList, setKelasList] = useState<KelasDoc[]>([]);
  const [buktiList, setBuktiList] = useState<BuktiDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedKelasId, setSelectedKelasId] = useState<string>("");

  const [form, setForm] = useState({
    tipe: "rps" as TipeBukti,
    namaFile: "",
    url: "",
    keterangan: "",
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const isAdmin = profile.role === "admin";
      const [k, b] = await Promise.all([
        listKelas(isAdmin ? [] : [where("dosenId", "==", user.uid)]),
        listBukti(isAdmin ? [] : [where("ownerId", "==", user.uid)]),
      ]);
      setKelasList(k);
      setBuktiList(b.filter((x) => x.kategoriBukti === "pembelajaran"));
      setSelectedKelasId((prev) =>
        prev && k.some((c) => c.id === prev) ? prev : (k[0]?.id ?? ""),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat kelas & bukti.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, profile]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleAddBukti(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !profile || !selectedKelasId) return;
    if (!form.namaFile.trim() || !form.url.trim()) {
      toast.error("Nama dokumen dan tautan URL wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      await createBukti({
        kelasId: selectedKelasId,
        ownerId: user.uid,
        diunggahOlehNama: profile.name,
        kategoriBukti: "pembelajaran",
        tipe: form.tipe,
        namaFile: form.namaFile,
        url: form.url,
        keterangan: form.keterangan,
      });
      setForm({ tipe: "rps", namaFile: "", url: "", keterangan: "" });
      toast.success("Tautan bukti pembelajaran ditambahkan.");
      await load();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menambah bukti.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteBukti(id);
      toast.success("Bukti pembelajaran dihapus.");
      setBuktiList((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus bukti.",
      );
    }
  }

  const selectedKelas = kelasList.find((k) => k.id === selectedKelasId);
  const filteredBukti = buktiList.filter((b) => b.kelasId === selectedKelasId);

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-slate-500">
          Panel Dosen / Kelas &amp; Bukti Pembelajaran
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Kelas Diampu &amp; Bukti Pembelajaran
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Tambahkan tautan dokumen pembelajaran (Google Drive, LMS, atau repositori
          resmi HTTPS) untuk setiap kelas yang Anda ampu.
        </p>
      </section>

      {loading ? (
        <div className="rounded-sm border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat kelas…
        </div>
      ) : kelasList.length === 0 ? (
        <div className="rounded-sm border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Belum ada kelas yang ditugaskan kepada Anda
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Administrator dapat menugaskan kelas melalui menu Admin → Kelas.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pilih Kelas ({kelasList.length})
            </p>
            {kelasList.map((k) => {
              const active = k.id === selectedKelasId;
              const count = buktiList.filter((b) => b.kelasId === k.id).length;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setSelectedKelasId(k.id)}
                  className={`w-full rounded-sm border p-3.5 text-left transition-colors ${
                    active
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  <p
                    className={`text-[11px] font-medium ${
                      active ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {k.kodeMK} · Kelas {k.namaKelas}
                  </p>
                  <p className="mt-1 text-sm font-semibold">{k.namaMK}</p>
                  <p
                    className={`mt-1 text-xs ${
                      active ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {k.sks} SKS · {count} bukti
                  </p>
                </button>
              );
            })}
          </aside>

          {selectedKelas && (
            <div className="space-y-6">
              <div className="rounded-sm border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">
                  {selectedKelas.kodeMK} · {selectedKelas.prodiNama ?? "Prodi"}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">
                  {selectedKelas.namaMK} — Kelas {selectedKelas.namaKelas}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedKelas.jadwal ?? "Jadwal belum diatur"} ·{" "}
                  {selectedKelas.sks} SKS · {selectedKelas.tahunAkademik ?? ""}
                </p>
              </div>

              <form
                onSubmit={handleAddBukti}
                className="space-y-4 rounded-sm border border-slate-200 bg-white p-5"
              >
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Plus size={16} />
                  Unggah Tautan Bukti Pembelajaran
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>Jenis Dokumen</Label>
                    <Select
                      aria-label="Jenis Dokumen"
                      className="mt-1 w-full"
                      selectedKey={form.tipe}
                      onSelectionChange={(key) => {
                        if (key == null) return;
                        setForm((p) => ({
                          ...p,
                          tipe: String(key) as TipeBukti,
                        }));
                      }}
                    >
                      <SelectTrigger className="rounded-sm border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem id="rps">RPS</SelectItem>
                        <SelectItem id="absensi">Rekap Absensi</SelectItem>
                        <SelectItem id="nilai">Daftar Nilai</SelectItem>
                        <SelectItem id="materi">Materi Ajar</SelectItem>
                        <SelectItem id="soal_ujian">Soal Ujian</SelectItem>
                        <SelectItem id="berita_acara">Berita Acara</SelectItem>
                        <SelectItem id="lainnya">Lainnya</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Nama Dokumen</Label>
                    <Input
                      required
                      value={form.namaFile}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, namaFile: e.target.value }))
                      }
                      placeholder="Contoh: RPS Ganjil 2026/2027"
                    />
                  </div>
                </div>
                <div>
                  <Label>Tautan URL (https://)</Label>
                  <Input
                    required
                    type="url"
                    value={form.url}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, url: e.target.value }))
                    }
                    placeholder="https://drive.google.com/..."
                  />
                </div>
                <div>
                  <Label>Keterangan (opsional)</Label>
                  <Input
                    value={form.keterangan}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, keterangan: e.target.value }))
                    }
                    placeholder="Catatan singkat isi dokumen..."
                  />
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" isDisabled={saving}>
                    {saving ? "Menyimpan…" : "Simpan Tautan Bukti"}
                  </Button>
                </div>
              </form>

              <section className="rounded-sm border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Daftar Bukti Kelas ({filteredBukti.length})
                  </h3>
                </div>
                {filteredBukti.length === 0 ? (
                  <p className="p-6 text-center text-sm text-slate-500">
                    Belum ada bukti pembelajaran pada kelas ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredBukti.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {b.namaFile}
                          </p>
                          <p className="text-xs text-slate-500">
                            {TIPE_BUKTI_LABELS[b.tipe]} · Diunggah{" "}
                            {formatTanggalId(b.createdAt)}
                            {b.keterangan ? ` · ${b.keterangan}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <a
                            href={b.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:underline"
                          >
                            Buka
                            <ExternalLink size={12} />
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleDelete(b.id)}
                            className="text-slate-400 hover:text-red-600"
                            title="Hapus bukti"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
