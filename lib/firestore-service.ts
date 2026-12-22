"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";
import type {
  AuditDoc,
  AuditItemDoc,
  BuktiDoc,
  EvaluasiMahasiswaDoc,
  HasilChecklist,
  HasilVerifikasi,
  InstrumenDoc,
  KelasDoc,
  LogAktivitasDoc,
  MataKuliahDoc,
  PendaftaranKelasDoc,
  PeriodeAkademikDoc,
  PeriodeAuditDoc,
  ProdiDoc,
  RiwayatTindakanItem,
  StandarMutuDoc,
  StatusAudit,
  StatusTindakan,
  TemuanDoc,
  TindakanKorektifDoc,
  UserPrivateInfo,
  UserProfile,
  UserRecord,
  UserRole,
  VerifikasiDoc,
} from "@/lib/sipmi-types";

function tsToIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string") return value;
  if (typeof value === "object" && value !== null && "toDate" in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === "function") return fn().toISOString();
  }
  return null;
}

function cleanOptional<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== "") {
      out[k] = v;
    }
  }
  return out;
}

function mapDoc<T>(id: string, raw: Record<string, unknown>): T {
  const normalized: Record<string, unknown> = { id, ...raw };
  for (const key of [
    "createdAt",
    "updatedAt",
    "selesaiPada",
    "dinilaiPada",
    "ditutupPada",
    "diajukanPada",
  ]) {
    if (key in normalized) {
      normalized[key] = tsToIso(normalized[key]);
    }
  }
  return normalized as T;
}

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${rand}`;
}

async function listCollection<T>(
  colName: string,
  constraints: QueryConstraint[] = [],
  maxItems = 100,
): Promise<T[]> {
  try {
    const q = query(collection(db, colName), ...constraints, limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapDoc<T>(d.id, d.data() as Record<string, unknown>),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName, auth.currentUser);
  }
}

export async function appendLog(input: {
  actorId: string;
  actorNama?: string;
  aksi: string;
  entitas: string;
  entitasId?: string;
  detail?: string;
}): Promise<void> {
  const id = generateId("log");
  try {
    await setDoc(
      doc(db, "log_aktivitas", id),
      cleanOptional({
        actorId: input.actorId,
        actorNama: input.actorNama?.slice(0, 120),
        aksi: input.aksi.slice(0, 80),
        entitas: input.entitas.slice(0, 60),
        entitasId: input.entitasId?.slice(0, 128),
        detail: input.detail?.slice(0, 500),
        createdAt: serverTimestamp(),
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `log_aktivitas/${id}`, auth.currentUser);
  }
}

// === Users ===
export async function listUsers(includePrivateForAdmin = false): Promise<UserRecord[]> {
  const publics = await listCollection<UserProfile>("users", [], 100);
  if (!includePrivateForAdmin) return publics;

  const merged: UserRecord[] = [];
  for (const p of publics) {
    try {
      const privSnap = await getDoc(doc(db, "users", p.uid, "private", "info"));
      if (privSnap.exists()) {
        const priv = privSnap.data() as UserPrivateInfo;
        merged.push({
          ...p,
          email: priv.email,
          nidnNim: priv.nidnNim,
          telepon: priv.telepon,
        });
      } else {
        merged.push(p);
      }
    } catch {
      merged.push(p);
    }
  }
  return merged;
}

export async function updateUserByAdmin(
  uid: string,
  payload: {
    name: string;
    role: UserRole;
    aktif: boolean;
    prodiId?: string;
    prodiNama?: string;
    angkatan?: number;
    nidnNim?: string;
    telepon?: string;
    email?: string;
  },
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const pubRef = doc(db, "users", uid);
    const pubSnap = await getDoc(pubRef);
    if (!pubSnap.exists()) throw new Error("Profil pengguna tidak ditemukan.");
    const existing = pubSnap.data();

    batch.set(
      pubRef,
      cleanOptional({
        uid,
        name: payload.name.trim().slice(0, 120),
        role: payload.role,
        aktif: payload.aktif,
        prodiId: payload.prodiId,
        prodiNama: payload.prodiNama?.slice(0, 120),
        angkatan: payload.angkatan,
        createdAt: existing.createdAt,
        updatedAt: serverTimestamp(),
      }),
    );

    if (payload.email || payload.nidnNim !== undefined || payload.telepon !== undefined) {
      const privRef = doc(db, "users", uid, "private", "info");
      const privSnap = await getDoc(privRef);
      const prevEmail = privSnap.exists() ? (privSnap.data().email as string) : "";
      const finalEmail = (payload.email || prevEmail || "").trim().slice(0, 160);
      if (finalEmail) {
        batch.set(
          privRef,
          cleanOptional({
            uid,
            email: finalEmail,
            nidnNim: payload.nidnNim?.trim().slice(0, 40),
            telepon: payload.telepon?.trim().slice(0, 30),
            updatedAt: serverTimestamp(),
          }),
        );
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`, auth.currentUser);
  }
}

// === Prodi ===
export const listProdi = () => listCollection<ProdiDoc>("prodi", [], 100);
export async function saveProdi(data: { id?: string; kode: string; nama: string; fakultas?: string; jenjang?: string }) {
  const id = data.id || generateId("prodi");
  try {
    const ref = doc(db, "prodi", id);
    if (data.id) {
      await updateDoc(ref, {
        kode: data.kode.trim().toUpperCase().slice(0, 32),
        nama: data.nama.trim().slice(0, 120),
        ...(data.fakultas !== undefined ? { fakultas: data.fakultas.trim().slice(0, 120) } : {}),
        ...(data.jenjang !== undefined ? { jenjang: data.jenjang.trim().slice(0, 20) } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, cleanOptional({
        kode: data.kode.trim().toUpperCase().slice(0, 32),
        nama: data.nama.trim().slice(0, 120),
        fakultas: data.fakultas?.trim().slice(0, 120),
        jenjang: data.jenjang?.trim().slice(0, 20),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `prodi/${id}`, auth.currentUser);
  }
}
export async function deleteProdi(id: string) {
  try { await deleteDoc(doc(db, "prodi", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `prodi/${id}`, auth.currentUser); }
}

// === Periode Akademik ===
export const listPeriodeAkademik = () => listCollection<PeriodeAkademikDoc>("periode_akademik", [], 50);
export async function savePeriodeAkademik(data: {
  id?: string;
  tahun: string;
  semester: "ganjil" | "genap";
  aktif: boolean;
  tanggalMulai?: string;
  tanggalSelesai?: string;
}) {
  const id = data.id || generateId("periode");
  try {
    const ref = doc(db, "periode_akademik", id);
    if (data.id) {
      await updateDoc(ref, {
        tahun: data.tahun.trim().slice(0, 20),
        semester: data.semester,
        aktif: data.aktif,
        ...(data.tanggalMulai ? { tanggalMulai: data.tanggalMulai } : {}),
        ...(data.tanggalSelesai ? { tanggalSelesai: data.tanggalSelesai } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, cleanOptional({
        tahun: data.tahun.trim().slice(0, 20),
        semester: data.semester,
        aktif: data.aktif,
        tanggalMulai: data.tanggalMulai,
        tanggalSelesai: data.tanggalSelesai,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `periode_akademik/${id}`, auth.currentUser);
  }
}
export async function deletePeriodeAkademik(id: string) {
  try { await deleteDoc(doc(db, "periode_akademik", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `periode_akademik/${id}`, auth.currentUser); }
}

// === Mata Kuliah ===
export const listMataKuliah = () => listCollection<MataKuliahDoc>("mata_kuliah", [], 100);
export async function saveMataKuliah(data: {
  id?: string;
  kode: string;
  nama: string;
  sks: number;
  semesterPaket?: number;
  prodiId: string;
  prodiNama?: string;
  deskripsi?: string;
  aktif: boolean;
}) {
  const id = data.id || generateId("mk");
  try {
    const ref = doc(db, "mata_kuliah", id);
    const payload = cleanOptional({
      kode: data.kode.trim().toUpperCase().slice(0, 32),
      nama: data.nama.trim().slice(0, 160),
      sks: Math.max(1, Math.min(12, Math.trunc(data.sks))),
      semesterPaket: data.semesterPaket,
      prodiId: data.prodiId,
      prodiNama: data.prodiNama?.slice(0, 120),
      deskripsi: data.deskripsi?.trim().slice(0, 1000),
      aktif: data.aktif,
      updatedAt: serverTimestamp(),
    });
    if (data.id) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `mata_kuliah/${id}`, auth.currentUser);
  }
}
export async function deleteMataKuliah(id: string) {
  try { await deleteDoc(doc(db, "mata_kuliah", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `mata_kuliah/${id}`, auth.currentUser); }
}

// === Kelas & Pendaftaran ===
export const listKelas = (constraints: QueryConstraint[] = []) =>
  listCollection<KelasDoc>("kelas", constraints, 100);
export async function saveKelas(data: {
  id?: string;
  mataKuliahId: string;
  kodeMK: string;
  namaMK: string;
  sks: number;
  periodeAkademikId: string;
  tahunAkademik?: string;
  semester?: "ganjil" | "genap";
  prodiId?: string;
  prodiNama?: string;
  namaKelas: string;
  kuota?: number;
  jadwal?: string;
  jumlahPertemuanRencana?: number;
  dosenId: string;
  dosenNama: string;
}) {
  const id = data.id || generateId("kelas");
  try {
    const ref = doc(db, "kelas", id);
    const payload = cleanOptional({
      mataKuliahId: data.mataKuliahId,
      kodeMK: data.kodeMK.trim().slice(0, 32),
      namaMK: data.namaMK.trim().slice(0, 160),
      sks: Math.max(1, Math.min(12, Math.trunc(data.sks))),
      periodeAkademikId: data.periodeAkademikId,
      tahunAkademik: data.tahunAkademik,
      semester: data.semester,
      prodiId: data.prodiId,
      prodiNama: data.prodiNama,
      namaKelas: data.namaKelas.trim().slice(0, 32),
      kuota: data.kuota,
      jadwal: data.jadwal?.trim().slice(0, 120),
      jumlahPertemuanRencana: data.jumlahPertemuanRencana,
      dosenId: data.dosenId,
      dosenNama: data.dosenNama.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
    if (data.id) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kelas/${id}`, auth.currentUser);
  }
}
export async function deleteKelas(id: string) {
  try { await deleteDoc(doc(db, "kelas", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `kelas/${id}`, auth.currentUser); }
}

export const listPendaftaran = (constraints: QueryConstraint[] = []) =>
  listCollection<PendaftaranKelasDoc>("pendaftaran_kelas", constraints, 100);
export async function addPendaftaran(kelasId: string, mahasiswaId: string, mahasiswaNama?: string) {
  const id = `${kelasId}__${mahasiswaId}`;
  try {
    await setDoc(
      doc(db, "pendaftaran_kelas", id),
      cleanOptional({
        kelasId,
        mahasiswaId,
        mahasiswaNama: mahasiswaNama?.slice(0, 120),
        createdAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pendaftaran_kelas/${id}`, auth.currentUser);
  }
}
export async function deletePendaftaran(id: string) {
  try { await deleteDoc(doc(db, "pendaftaran_kelas", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `pendaftaran_kelas/${id}`, auth.currentUser); }
}

// === Standar Mutu & Instrumen ===
export const listStandarMutu = () => listCollection<StandarMutuDoc>("standar_mutu", [], 100);
export async function saveStandarMutu(data: {
  id?: string;
  kode: string;
  nama: string;
  deskripsi?: string;
  acuan?: string;
  aktif: boolean;
}) {
  const id = data.id || generateId("std");
  try {
    const ref = doc(db, "standar_mutu", id);
    const payload = cleanOptional({
      kode: data.kode.trim().toUpperCase().slice(0, 40),
      nama: data.nama.trim().slice(0, 160),
      deskripsi: data.deskripsi?.trim().slice(0, 1000),
      acuan: data.acuan?.trim().slice(0, 120),
      aktif: data.aktif,
      updatedAt: serverTimestamp(),
    });
    if (data.id) await updateDoc(ref, payload);
    else await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `standar_mutu/${id}`, auth.currentUser);
  }
}
export async function deleteStandarMutu(id: string) {
  try { await deleteDoc(doc(db, "standar_mutu", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `standar_mutu/${id}`, auth.currentUser); }
}

export const listInstrumen = () => listCollection<InstrumenDoc>("instrumen", [], 100);
export async function saveInstrumen(data: Omit<InstrumenDoc, "id" | "createdAt" | "updatedAt"> & { id?: string }) {
  const id = data.id || generateId("ins");
  try {
    const ref = doc(db, "instrumen", id);
    const payload = cleanOptional({
      standarId: data.standarId,
      standarKode: data.standarKode?.slice(0, 40),
      kode: data.kode.trim().toUpperCase().slice(0, 40),
      kategori: data.kategori,
      pertanyaan: data.pertanyaan.trim().slice(0, 1000),
      panduanBukti: data.panduanBukti?.trim().slice(0, 1000),
      bobot: Math.max(1, Math.min(100, Math.trunc(data.bobot))),
      wajibBukti: data.wajibBukti,
      urutan: Math.max(0, Math.min(1000, Math.trunc(data.urutan))),
      aktif: data.aktif,
      updatedAt: serverTimestamp(),
    });
    if (data.id) await updateDoc(ref, payload);
    else await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `instrumen/${id}`, auth.currentUser);
  }
}
export async function deleteInstrumen(id: string) {
  try { await deleteDoc(doc(db, "instrumen", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `instrumen/${id}`, auth.currentUser); }
}

// === Periode Audit ===
export const listPeriodeAudit = () => listCollection<PeriodeAuditDoc>("periode_audit", [], 50);
export async function savePeriodeAudit(data: Omit<PeriodeAuditDoc, "id" | "createdAt" | "updatedAt"> & { id?: string }) {
  const id = data.id || generateId("pa");
  try {
    const ref = doc(db, "periode_audit", id);
    const payload = cleanOptional({
      nama: data.nama.trim().slice(0, 120),
      periodeAkademikId: data.periodeAkademikId,
      tanggalMulai: data.tanggalMulai,
      tanggalSelesai: data.tanggalSelesai,
      batasTindakanKorektifHari: Math.max(1, Math.min(365, Math.trunc(data.batasTindakanKorektifHari))),
      status: data.status,
      catatan: data.catatan?.trim().slice(0, 1000),
      ...(data.id ? {} : { dibuatOleh: data.dibuatOleh }),
      updatedAt: serverTimestamp(),
    });
    if (data.id) await updateDoc(ref, payload);
    else await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `periode_audit/${id}`, auth.currentUser);
  }
}
export async function deletePeriodeAudit(id: string) {
  try { await deleteDoc(doc(db, "periode_audit", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `periode_audit/${id}`, auth.currentUser); }
}

// === Audit & Audit Items ===
export const listAudits = (constraints: QueryConstraint[] = []) =>
  listCollection<AuditDoc>("audit", constraints, 100);
export const listAuditItems = (constraints: QueryConstraint[] = []) =>
  listCollection<AuditItemDoc>("audit_item", constraints, 200);

export async function createAuditWithItems(input: {
  periodeAuditId: string;
  periodeAuditNama: string;
  batasTindakanKorektifHari: number;
  kelas: KelasDoc;
  auditorId: string;
  auditorNama: string;
  tanggalAudit?: string;
  instrumenList: InstrumenDoc[];
}): Promise<string> {
  if (input.auditorId === input.kelas.dosenId) {
    throw new Error("Auditor tidak boleh mengaudit kelas yang diampunya sendiri.");
  }
  const auditId = generateId("audit");
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, "audit", auditId),
      cleanOptional({
        periodeAuditId: input.periodeAuditId,
        periodeAuditNama: input.periodeAuditNama.slice(0, 120),
        batasTindakanKorektifHari: input.batasTindakanKorektifHari,
        kelasId: input.kelas.id,
        kodeMK: input.kelas.kodeMK,
        namaMK: input.kelas.namaMK,
        namaKelas: input.kelas.namaKelas,
        prodiNama: input.kelas.prodiNama,
        dosenId: input.kelas.dosenId,
        dosenNama: input.kelas.dosenNama,
        auditorId: input.auditorId,
        auditorNama: input.auditorNama.slice(0, 120),
        tanggalAudit: input.tanggalAudit,
        status: "dijadwalkan",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    const activeInstrumen = input.instrumenList.filter((i) => i.aktif).slice(0, 30);
    for (const ins of activeInstrumen) {
      const itemId = `${auditId}__${ins.id}`;
      batch.set(
        doc(db, "audit_item", itemId),
        cleanOptional({
          auditId,
          kelasId: input.kelas.id,
          dosenId: input.kelas.dosenId,
          auditorId: input.auditorId,
          instrumenId: ins.id,
          kodeInstrumen: ins.kode,
          kategori: ins.kategori,
          pertanyaanSnapshot: ins.pertanyaan,
          panduanBukti: ins.panduanBukti,
          bobotSnapshot: ins.bobot,
          wajibBukti: ins.wajibBukti,
          urutan: ins.urutan,
          hasil: "belum_dinilai",
          catatan: "",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }
    await batch.commit();
    return auditId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `audit/${auditId}`, auth.currentUser);
  }
}

export async function deleteAudit(id: string) {
  try { await deleteDoc(doc(db, "audit", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `audit/${id}`, auth.currentUser); }
}

export function hitungSkorAudit(items: AuditItemDoc[]): number | null {
  let totalBobot = 0;
  let skorBobot = 0;
  for (const item of items) {
    if (item.hasil === "belum_dinilai" || item.hasil === "tidak_berlaku") continue;
    totalBobot += item.bobotSnapshot;
    if (item.hasil === "sesuai") skorBobot += item.bobotSnapshot;
    else if (item.hasil === "observasi") skorBobot += item.bobotSnapshot * 0.5;
  }
  if (totalBobot === 0) return null;
  return Number(((skorBobot / totalBobot) * 100).toFixed(1));
}

export async function saveAuditItemAssessment(input: {
  item: AuditItemDoc;
  hasil: HasilChecklist;
  catatan: string;
  auditorUid: string;
  auditorNama: string;
  allAuditItems: AuditItemDoc[];
  currentAuditStatus: StatusAudit;
}): Promise<number | null> {
  try {
    const updatedList = input.allAuditItems.map((it) =>
      it.id === input.item.id ? { ...it, hasil: input.hasil } : it,
    );
    const nextSkor = hitungSkorAudit(updatedList);
    const batch = writeBatch(db);
    batch.update(doc(db, "audit_item", input.item.id), {
      hasil: input.hasil,
      catatan: input.catatan.trim().slice(0, 2000),
      dinilaiOleh: input.auditorUid,
      dinilaiOlehNama: input.auditorNama.slice(0, 120),
      dinilaiPada: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const auditPatch: Record<string, unknown> = {
      status: input.currentAuditStatus === "dijadwalkan" ? "berjalan" : input.currentAuditStatus,
      updatedAt: serverTimestamp(),
    };
    if (nextSkor !== null) auditPatch.skor = nextSkor;
    batch.update(doc(db, "audit", input.item.auditId), auditPatch);
    await batch.commit();
    return nextSkor;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `audit_item/${input.item.id}`, auth.currentUser);
  }
}

export async function completeAudit(input: {
  auditId: string;
  kesimpulan: string;
  skor: number | null;
}): Promise<void> {
  try {
    const patch: Record<string, unknown> = {
      status: "selesai",
      kesimpulan: input.kesimpulan.trim().slice(0, 2000),
      selesaiPada: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.skor !== null) patch.skor = input.skor;
    await updateDoc(doc(db, "audit", input.auditId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `audit/${input.auditId}`, auth.currentUser);
  }
}

// === Bukti ===
export const listBukti = (constraints: QueryConstraint[] = []) =>
  listCollection<BuktiDoc>("bukti", constraints, 100);
export async function createBukti(input: {
  kelasId: string;
  auditItemId?: string;
  tindakanId?: string;
  ownerId: string;
  diunggahOlehNama: string;
  kategoriBukti: "pembelajaran" | "perbaikan";
  tipe: BuktiDoc["tipe"];
  namaFile: string;
  url: string;
  keterangan?: string;
}): Promise<string> {
  const trimmedUrl = input.url.trim();
  if (!trimmedUrl.startsWith("https://") && !trimmedUrl.startsWith("http://")) {
    throw new Error("Tautan bukti harus diawali https:// atau http://");
  }
  const id = generateId("bukti");
  try {
    await setDoc(
      doc(db, "bukti", id),
      cleanOptional({
        kelasId: input.kelasId,
        auditItemId: input.auditItemId,
        tindakanId: input.tindakanId,
        ownerId: input.ownerId,
        diunggahOlehNama: input.diunggahOlehNama.slice(0, 120),
        kategoriBukti: input.kategoriBukti,
        tipe: input.tipe,
        namaFile: input.namaFile.trim().slice(0, 200),
        url: trimmedUrl.slice(0, 500),
        isExternalLink: true,
        keterangan: input.keterangan?.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `bukti/${id}`, auth.currentUser);
  }
}
export async function deleteBukti(id: string) {
  try { await deleteDoc(doc(db, "bukti", id)); }
  catch (error) { handleFirestoreError(error, OperationType.DELETE, `bukti/${id}`, auth.currentUser); }
}

// === Temuan ===
export const listTemuan = (constraints: QueryConstraint[] = []) =>
  listCollection<TemuanDoc>("temuan", constraints, 100);
export async function createTemuan(input: {
  audit: AuditDoc;
  auditItemId?: string;
  kodeInstrumen?: string;
  kategori: TemuanDoc["kategori"];
  deskripsi: string;
  akibat?: string;
  rekomendasi?: string;
  tenggat?: string;
  auditorUid: string;
  auditorNama: string;
}): Promise<string> {
  const id = generateId("temuan");
  const shortNum = String(Date.now()).slice(-4);
  const kode = `TMN-${new Date().getFullYear()}-${shortNum}`;
  try {
    await setDoc(
      doc(db, "temuan", id),
      cleanOptional({
        kode,
        auditId: input.audit.id,
        kelasId: input.audit.kelasId,
        dosenId: input.audit.dosenId,
        auditorId: input.auditorUid,
        dibuatOlehNama: input.auditorNama.slice(0, 120),
        auditItemId: input.auditItemId,
        kodeInstrumen: input.kodeInstrumen,
        kategori: input.kategori,
        deskripsi: input.deskripsi.trim().slice(0, 2000),
        akibat: input.akibat?.trim().slice(0, 2000),
        rekomendasi: input.rekomendasi?.trim().slice(0, 2000),
        status: "terbuka",
        tenggat: input.tenggat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `temuan/${id}`, auth.currentUser);
  }
}

// === Tindakan Korektif & Verifikasi ===
export const listTindakan = (constraints: QueryConstraint[] = []) =>
  listCollection<TindakanKorektifDoc>("tindakan_korektif", constraints, 100);
export const listVerifikasi = (constraints: QueryConstraint[] = []) =>
  listCollection<VerifikasiDoc>("verifikasi", constraints, 100);

function pushRiwayat(
  prev: RiwayatTindakanItem[] | undefined,
  entry: Omit<RiwayatTindakanItem, "id" | "waktu">,
): RiwayatTindakanItem[] {
  const next: RiwayatTindakanItem[] = [
    ...(prev ?? []),
    {
      id: generateId("rw"),
      waktu: new Date().toISOString(),
      ...entry,
    },
  ];
  return next.slice(-20);
}

export async function createOrSaveTindakan(input: {
  existing?: TindakanKorektifDoc;
  temuan: TemuanDoc;
  dosenUid: string;
  dosenNama: string;
  akarMasalah: string;
  koreksi: string;
  tindakanPencegahan?: string;
  batasWaktu: string;
  status: "draft" | "diajukan";
}): Promise<string> {
  const id = input.existing?.id || generateId("tindakan");
  const riwayat = pushRiwayat(input.existing?.riwayat, {
    aktor: input.dosenNama,
    peran: "dosen",
    aksi:
      input.status === "diajukan"
        ? "Mengajukan rencana tindakan korektif"
        : "Menyimpan draft rencana tindakan korektif",
    statusBaru: input.status,
    catatan: input.koreksi.trim().slice(0, 200),
  });
  try {
    const ref = doc(db, "tindakan_korektif", id);
    if (input.existing) {
      await updateDoc(ref, {
        akarMasalah: input.akarMasalah.trim().slice(0, 2000),
        koreksi: input.koreksi.trim().slice(0, 2000),
        ...(input.tindakanPencegahan !== undefined
          ? { tindakanPencegahan: input.tindakanPencegahan.trim().slice(0, 2000) }
          : {}),
        batasWaktu: input.batasWaktu,
        status: input.status,
        riwayat,
        ...(input.status === "diajukan" ? { diajukanPada: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        cleanOptional({
          temuanId: input.temuan.id,
          temuanKode: input.temuan.kode,
          kelasId: input.temuan.kelasId,
          auditorId: input.temuan.auditorId,
          penanggungJawabId: input.dosenUid,
          penanggungJawabNama: input.dosenNama.slice(0, 120),
          akarMasalah: input.akarMasalah.trim().slice(0, 2000),
          koreksi: input.koreksi.trim().slice(0, 2000),
          tindakanPencegahan: input.tindakanPencegahan?.trim().slice(0, 2000),
          batasWaktu: input.batasWaktu,
          status: input.status,
          riwayat,
          diajukanPada: input.status === "diajukan" ? serverTimestamp() : undefined,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tindakan_korektif/${id}`, auth.currentUser);
  }
}

export async function updatePelaksanaanTindakan(input: {
  tindakan: TindakanKorektifDoc;
  dosenNama: string;
  catatanPelaksanaan?: string;
  status: "dikerjakan" | "selesai";
}): Promise<void> {
  const riwayat = pushRiwayat(input.tindakan.riwayat, {
    aktor: input.dosenNama,
    peran: "dosen",
    aksi:
      input.status === "selesai"
        ? "Mengajukan hasil perbaikan untuk verifikasi auditor"
        : "Memulai pelaksanaan tindakan perbaikan",
    statusBaru: input.status,
    catatan: (input.catatanPelaksanaan || "").trim().slice(0, 200),
  });
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "tindakan_korektif", input.tindakan.id), {
      ...(input.catatanPelaksanaan !== undefined
        ? { catatanPelaksanaan: input.catatanPelaksanaan.trim().slice(0, 2000) }
        : {}),
      status: input.status,
      riwayat,
      ...(input.status === "selesai" ? { selesaiPada: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "temuan", input.tindakan.temuanId), {
      status: input.status === "selesai" ? "menunggu_verifikasi" : "dalam_perbaikan",
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `tindakan_korektif/${input.tindakan.id}`,
      auth.currentUser,
    );
  }
}

export async function reviewTindakanByAuditor(input: {
  tindakan: TindakanKorektifDoc;
  auditorNama: string;
  keputusan: "disetujui" | "ditolak";
  catatanPersetujuan: string;
}): Promise<void> {
  const riwayat = pushRiwayat(input.tindakan.riwayat, {
    aktor: input.auditorNama,
    peran: "auditor",
    aksi:
      input.keputusan === "disetujui"
        ? "Menyetujui rencana tindakan korektif"
        : "Menolak rencana tindakan korektif",
    statusBaru: input.keputusan,
    catatan: input.catatanPersetujuan.trim().slice(0, 200),
  });
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "tindakan_korektif", input.tindakan.id), {
      status: input.keputusan,
      catatanPersetujuan: input.catatanPersetujuan.trim().slice(0, 2000),
      riwayat,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "temuan", input.tindakan.temuanId), {
      status: input.keputusan === "disetujui" ? "dalam_perbaikan" : "menunggu_tindakan",
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `tindakan_korektif/${input.tindakan.id}`,
      auth.currentUser,
    );
  }
}

export async function verifyTindakanByAuditor(input: {
  tindakan: TindakanKorektifDoc;
  verifikatorUid: string;
  verifikatorNama: string;
  hasil: HasilVerifikasi;
  catatan: string;
}): Promise<void> {
  if (input.verifikatorUid === input.tindakan.penanggungJawabId) {
    throw new Error("Tidak dapat memverifikasi tindakan korektif milik sendiri.");
  }
  const verId = generateId("ver");
  const nextStatus: StatusTindakan =
    input.hasil === "efektif" ? "selesai" : "dikerjakan";
  const riwayat = pushRiwayat(input.tindakan.riwayat, {
    aktor: input.verifikatorNama,
    peran: "auditor",
    aksi:
      input.hasil === "efektif"
        ? "Verifikasi efektif — temuan ditutup"
        : "Verifikasi belum efektif — perlu perbaikan ulang",
    statusBaru: nextStatus,
    catatan: input.catatan.trim().slice(0, 200),
  });
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, "verifikasi", verId),
      cleanOptional({
        tindakanId: input.tindakan.id,
        temuanId: input.tindakan.temuanId,
        kelasId: input.tindakan.kelasId,
        dosenId: input.tindakan.penanggungJawabId,
        verifikatorId: input.verifikatorUid,
        verifikatorNama: input.verifikatorNama.slice(0, 120),
        hasil: input.hasil,
        catatan: input.catatan.trim().slice(0, 2000),
        createdAt: serverTimestamp(),
      }),
    );
    batch.update(doc(db, "tindakan_korektif", input.tindakan.id), {
      status: nextStatus,
      catatanPersetujuan: input.catatan.trim().slice(0, 2000),
      riwayat,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "temuan", input.tindakan.temuanId), {
      status: input.hasil === "efektif" ? "ditutup" : "dalam_perbaikan",
      ...(input.hasil === "efektif" ? { ditutupPada: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `verifikasi/${verId}`, auth.currentUser);
  }
}

// === Evaluasi Mahasiswa (Atomic Transaction 1x per mahasiswa per kelas) ===
export const listEvaluasi = (constraints: QueryConstraint[] = []) =>
  listCollection<EvaluasiMahasiswaDoc>("evaluasi_mahasiswa", constraints, 100);

export async function submitEvaluasiOnce(input: {
  kelasId: string;
  mahasiswaId: string;
  mahasiswaNama: string;
  skorMateri: number;
  skorPenyampaian: number;
  skorKetepatanWaktu: number;
  komentar?: string;
}): Promise<string> {
  const evalId = `${input.kelasId}__${input.mahasiswaId}`;
  const evalRef = doc(db, "evaluasi_mahasiswa", evalId);
  const skorRata = Number(
    (
      (input.skorMateri + input.skorPenyampaian + input.skorKetepatanWaktu) /
      3
    ).toFixed(1),
  );
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(evalRef);
      if (snap.exists()) {
        throw new Error("Anda sudah mengisi evaluasi untuk kelas ini.");
      }
      tx.set(
        evalRef,
        cleanOptional({
          kelasId: input.kelasId,
          mahasiswaId: input.mahasiswaId,
          mahasiswaNama: input.mahasiswaNama.slice(0, 120),
          skorMateri: Math.trunc(input.skorMateri),
          skorPenyampaian: Math.trunc(input.skorPenyampaian),
          skorKetepatanWaktu: Math.trunc(input.skorKetepatanWaktu),
          skorRata,
          komentar: input.komentar?.trim().slice(0, 1000),
          createdAt: serverTimestamp(),
        }),
      );
    });
    return evalId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `evaluasi_mahasiswa/${evalId}`,
      auth.currentUser,
    );
  }
}

// === Log Aktivitas ===
export const listLogs = () => listCollection<LogAktivitasDoc>("log_aktivitas", [], 100);

// === Explicit Admin One-Time Seed ===
export async function checkSeedMeta(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, "settings", "seed_meta"));
    return snap.exists() && snap.data().seeded === true;
  } catch {
    return false;
  }
}

export async function seedInitialAcademicData(adminUid: string): Promise<void> {
  try {
    const sentinelRef = doc(db, "settings", "seed_meta");
    const existing = await getDoc(sentinelRef);
    if (existing.exists() && existing.data().seeded === true) {
      throw new Error("Data awal sudah pernah disinkronkan sebelumnya.");
    }

    // Batch 1: Master Akademik (prodi, periode_akademik, mata_kuliah, standar_mutu, instrumen, periode_audit)
    const masterBatch = writeBatch(db);
    masterBatch.set(doc(db, "prodi", "prodi-kesmas"), {
      kode: "KESMAS",
      nama: "Kesehatan Masyarakat",
      fakultas: "Fakultas Ilmu Kesehatan",
      jenjang: "S1",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "prodi", "prodi-gizi"), {
      kode: "GIZI",
      nama: "Gizi",
      fakultas: "Fakultas Ilmu Kesehatan",
      jenjang: "S1",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "periode_akademik", "periode-2026-ganjil"), {
      tahun: "2026/2027",
      semester: "ganjil",
      aktif: true,
      tanggalMulai: "2026-09-01",
      tanggalSelesai: "2027-01-31",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "mata_kuliah", "mk-epid-101"), {
      kode: "EPID-101",
      nama: "Dasar Epidemiologi",
      sks: 3,
      semesterPaket: 1,
      prodiId: "prodi-kesmas",
      prodiNama: "Kesehatan Masyarakat",
      aktif: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "mata_kuliah", "mk-bios-204"), {
      kode: "BIOS-204",
      nama: "Biostatistika Terapan",
      sks: 3,
      semesterPaket: 3,
      prodiId: "prodi-kesmas",
      prodiNama: "Kesehatan Masyarakat",
      aktif: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "standar_mutu", "std-pemb-01"), {
      kode: "SPMI-PEMB-01",
      nama: "Standar Proses & Penilaian Pembelajaran",
      deskripsi: "Standar mutu pelaksanaan pembelajaran, RPS, absensi, dan evaluasi CPMK.",
      acuan: "SN-Dikti",
      aktif: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "instrumen", "ins-rps-01"), {
      standarId: "std-pemb-01",
      standarKode: "SPMI-PEMB-01",
      kode: "INS-RPS-01",
      kategori: "rps",
      pertanyaan: "Apakah dosen menyediakan RPS sesuai format terbaru dan memuat CPMK serta rencana evaluasi?",
      panduanBukti: "Dokumen RPS yang telah ditandatangani kaprodi.",
      bobot: 2,
      wajibBukti: true,
      urutan: 1,
      aktif: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "instrumen", "ins-keh-01"), {
      standarId: "std-pemb-01",
      standarKode: "SPMI-PEMB-01",
      kode: "INS-KEH-01",
      kategori: "kehadiran",
      pertanyaan: "Apakah kehadiran dosen dan mahasiswa tercatat secara konsisten sesuai rencana pertemuan?",
      panduanBukti: "Rekap absensi dan berita acara perkuliahan.",
      bobot: 2,
      wajibBukti: true,
      urutan: 2,
      aktif: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "instrumen", "ins-nil-01"), {
      standarId: "std-pemb-01",
      standarKode: "SPMI-PEMB-01",
      kode: "INS-NIL-01",
      kategori: "penilaian",
      pertanyaan: "Apakah rubrik penilaian tugas dan ujian tersedia serta diterapkan secara objektif?",
      panduanBukti: "Rubrik penilaian dan contoh lembar penilaian tugas mahasiswa.",
      bobot: 2,
      wajibBukti: true,
      urutan: 3,
      aktif: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(doc(db, "periode_audit", "pa-2026-ganjil"), {
      nama: "AMI Ganjil 2026/2027",
      periodeAkademikId: "periode-2026-ganjil",
      tanggalMulai: "2026-11-10",
      tanggalSelesai: "2026-12-31",
      batasTindakanKorektifHari: 14,
      status: "berjalan",
      dibuatOleh: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    masterBatch.set(sentinelRef, {
      seeded: true,
      seededBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    await masterBatch.commit();

    await appendLog({
      actorId: adminUid,
      aksi: "firestore.seed_initial",
      entitas: "settings",
      entitasId: "seed_meta",
      detail: "Menyinkronkan master prodi, periode, mata kuliah, standar mutu, instrumen, dan periode audit.",
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "settings/seed_meta", auth.currentUser);
  }
}

// Re-export query helpers for clean component imports
export { where, limit };
