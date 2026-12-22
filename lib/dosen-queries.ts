import {
  getLocalStore,
  type LocalAudit,
  type LocalAuditItem,
  type LocalBukti,
  type LocalKelas,
  type LocalTemuan,
  type LocalTindakanKorektif,
  type LocalVerifikasi,
} from "./local-store";

export type DosenKelasDetail = LocalKelas & {
  audit: LocalAudit | null;
  buktiPembelajaran: LocalBukti[];
  jumlahTemuanTerbuka: number;
};

export type DosenAuditDetail = LocalAudit & {
  kelas: LocalKelas;
  items: (LocalAuditItem & { bukti: LocalBukti[] })[];
  jumlahTemuan: number;
  jumlahDinilai: number;
};

export type DosenTemuanDetail = LocalTemuan & {
  kelas: LocalKelas;
  audit: LocalAudit;
  pertanyaanInstrumen: string | null;
  tindakanTerbaru: LocalTindakanKorektif | null;
  semuaTindakan: (LocalTindakanKorektif & {
    buktiPerbaikan: LocalBukti[];
    verifikasi: LocalVerifikasi[];
  })[];
};

export type DosenTindakanDetail = LocalTindakanKorektif & {
  temuan: LocalTemuan;
  kelas: LocalKelas;
  audit: LocalAudit;
  buktiPerbaikan: LocalBukti[];
  verifikasi: LocalVerifikasi[];
};

export function getDosenDashboardData(dosenId: string) {
  const store = getLocalStore();

  const kelasSaya = store.kelas.filter((k) => k.dosenId === dosenId);
  const kelasIds = new Set(kelasSaya.map((k) => k.id));

  const audits = store.audits.filter((a) => kelasIds.has(a.kelasId));
  const temuan = store.temuan
    .filter((t) => kelasIds.has(t.kelasId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const bukti = store.bukti
    .filter((b) => kelasIds.has(b.kelasId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const temuanIds = new Set(temuan.map((t) => t.id));
  const tindakan = store.tindakan
    .filter((tk) => temuanIds.has(tk.temuanId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const scoredAudits = audits.filter((a) => a.skor !== null);
  const rataRataSkor =
    scoredAudits.length > 0
      ? Number(
          (
            scoredAudits.reduce((sum, a) => sum + (a.skor ?? 0), 0) /
            scoredAudits.length
          ).toFixed(1),
        )
      : null;

  const kelasMap = new Map(kelasSaya.map((k) => [k.id, k]));
  const temuanMap = new Map(temuan.map((t) => [t.id, t]));

  const prioritasTemuan = temuan
    .filter((t) => t.status !== "ditutup")
    .map((t) => ({
      ...t,
      kelas: kelasMap.get(t.kelasId)!,
      tindakan: tindakan.find((tk) => tk.temuanId === t.id) ?? null,
    }))
    .slice(0, 5);

  const tindakanAktif = tindakan
    .map((tk) => {
      const t = temuanMap.get(tk.temuanId);
      if (!t) return null;
      return {
        ...tk,
        kodeTemuan: t.kode,
        kategoriTemuan: t.kategori,
        statusTemuan: t.status,
        kelas: kelasMap.get(t.kelasId)!,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .slice(0, 5);

  return {
    stats: {
      totalKelas: kelasSaya.length,
      totalBuktiPembelajaran: bukti.filter(
        (b) => b.kategoriBukti === "pembelajaran",
      ).length,
      totalBuktiPerbaikan: bukti.filter((b) => b.kategoriBukti === "perbaikan")
        .length,
      auditSelesai: audits.filter((a) => a.status === "selesai").length,
      totalAudit: audits.length,
      rataRataSkor,
      temuanTerbuka: temuan.filter((t) => t.status !== "ditutup").length,
      temuanDitutup: temuan.filter((t) => t.status === "ditutup").length,
      totalTemuan: temuan.length,
      tindakanDraftAtauDitolak: tindakan.filter(
        (tk) => tk.status === "draft" || tk.status === "ditolak",
      ).length,
      tindakanBerjalan: tindakan.filter(
        (tk) => tk.status === "disetujui" || tk.status === "dikerjakan",
      ).length,
      menungguVerifikasi: tindakan.filter((tk) => tk.status === "selesai")
        .length,
    },
    kelasRingkasan: kelasSaya.map((k) => {
      const audit = audits.find((a) => a.kelasId === k.id) ?? null;
      return {
        ...k,
        auditStatus: audit?.status ?? null,
        auditSkor: audit?.skor ?? null,
        jumlahBukti: bukti.filter(
          (b) => b.kelasId === k.id && b.kategoriBukti === "pembelajaran",
        ).length,
        temuanTerbuka: temuan.filter(
          (t) => t.kelasId === k.id && t.status !== "ditutup",
        ).length,
      };
    }),
    prioritasTemuan,
    tindakanAktif,
  };
}

export function getDosenKelasData(dosenId: string): {
  kelasList: DosenKelasDetail[];
  checklistOptions: { id: string; kelasId: string; label: string }[];
} {
  const store = getLocalStore();
  const kelasSaya = store.kelas.filter((k) => k.dosenId === dosenId);
  const kelasIds = new Set(kelasSaya.map((k) => k.id));

  const kelasList: DosenKelasDetail[] = kelasSaya.map((k) => {
    const audit = store.audits.find((a) => a.kelasId === k.id) ?? null;
    const buktiPembelajaran = store.bukti
      .filter((b) => b.kelasId === k.id && b.kategoriBukti === "pembelajaran")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const jumlahTemuanTerbuka = store.temuan.filter(
      (t) => t.kelasId === k.id && t.status !== "ditutup",
    ).length;

    return {
      ...k,
      audit,
      buktiPembelajaran,
      jumlahTemuanTerbuka,
    };
  });

  const checklistOptions = store.audits
    .filter((a) => kelasIds.has(a.kelasId))
    .flatMap((a) =>
      store.auditItems
        .filter((item) => item.auditId === a.id)
        .sort((x, y) => x.urutan - y.urutan)
        .map((item) => ({
          id: item.id,
          kelasId: a.kelasId,
          label: `${item.kodeInstrumen} — ${item.kategori}`,
        })),
    );

  return { kelasList, checklistOptions };
}

export function getDosenAuditsData(dosenId: string): DosenAuditDetail[] {
  const store = getLocalStore();
  const kelasSaya = store.kelas.filter((k) => k.dosenId === dosenId);
  const kelasMap = new Map(kelasSaya.map((k) => [k.id, k]));

  return store.audits
    .filter((a) => kelasMap.has(a.kelasId))
    .map((a) => {
      const kelas = kelasMap.get(a.kelasId)!;
      const items = store.auditItems
        .filter((item) => item.auditId === a.id)
        .sort((x, y) => x.urutan - y.urutan)
        .map((item) => ({
          ...item,
          bukti: store.bukti.filter(
            (b) => b.kelasId === a.kelasId && b.auditItemId === item.id,
          ),
        }));

      return {
        ...a,
        kelas,
        items,
        jumlahTemuan: store.temuan.filter((t) => t.auditId === a.id).length,
        jumlahDinilai: items.filter((item) => item.hasil !== "belum_dinilai")
          .length,
      };
    });
}

export function getDosenTemuanData(dosenId: string): DosenTemuanDetail[] {
  const store = getLocalStore();
  const kelasSaya = store.kelas.filter((k) => k.dosenId === dosenId);
  const kelasMap = new Map(kelasSaya.map((k) => [k.id, k]));

  return store.temuan
    .filter((t) => kelasMap.has(t.kelasId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((t) => {
      const kelas = kelasMap.get(t.kelasId)!;
      const audit = store.audits.find((a) => a.id === t.auditId)!;
      const auditItem = t.auditItemId
        ? store.auditItems.find((i) => i.id === t.auditItemId)
        : null;
      const semuaTindakan = store.tindakan
        .filter((tk) => tk.temuanId === t.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((tk) => ({
          ...tk,
          buktiPerbaikan: store.bukti
            .filter((b) => b.tindakanId === tk.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          verifikasi: store.verifikasi
            .filter((v) => v.tindakanId === tk.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        }));

      return {
        ...t,
        kelas,
        audit,
        pertanyaanInstrumen: auditItem?.pertanyaan ?? null,
        tindakanTerbaru: semuaTindakan[0] ?? null,
        semuaTindakan,
      };
    });
}

export function getDosenTindakanPageData(dosenId: string): {
  tindakanList: DosenTindakanDetail[];
  temuanSiapTindakan: {
    id: string;
    kode: string;
    kategori: string;
    deskripsi: string;
    tenggat: string;
    namaMK: string;
    namaKelas: string;
    rekomendasi: string;
  }[];
} {
  const store = getLocalStore();
  const kelasSaya = store.kelas.filter((k) => k.dosenId === dosenId);
  const kelasMap = new Map(kelasSaya.map((k) => [k.id, k]));

  const temuanSaya = store.temuan.filter((t) => kelasMap.has(t.kelasId));
  const temuanMap = new Map(temuanSaya.map((t) => [t.id, t]));

  const tindakanList: DosenTindakanDetail[] = store.tindakan
    .filter((tk) => temuanMap.has(tk.temuanId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((tk) => {
      const temuan = temuanMap.get(tk.temuanId)!;
      const kelas = kelasMap.get(temuan.kelasId)!;
      const audit = store.audits.find((a) => a.id === temuan.auditId)!;
      return {
        ...tk,
        temuan,
        kelas,
        audit,
        buktiPerbaikan: store.bukti
          .filter((b) => b.tindakanId === tk.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        verifikasi: store.verifikasi
          .filter((v) => v.tindakanId === tk.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      };
    });

  const temuanSiapTindakan = temuanSaya
    .filter((t) => {
      if (t.status === "ditutup") return false;
      const existing = store.tindakan.some((tk) => tk.temuanId === t.id);
      return !existing;
    })
    .map((t) => {
      const kelas = kelasMap.get(t.kelasId)!;
      return {
        id: t.id,
        kode: t.kode,
        kategori: t.kategori,
        deskripsi: t.deskripsi,
        tenggat: t.tenggat,
        namaMK: kelas.namaMK,
        namaKelas: kelas.namaKelas,
        rekomendasi: t.rekomendasi,
      };
    });

  return { tindakanList, temuanSiapTindakan };
}
