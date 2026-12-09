import { relations } from "drizzle-orm";
import { prodi, periodeAkademik, user, session, account } from "./core";
import { mataKuliah, kelas, pendaftaranKelas } from "./akademik";
import { standarMutu, instrumen } from "./mutu";
import { periodeAudit, audit, auditItem, bukti, temuan, tindakanKorektif, verifikasi } from "./audit";
import { kuesioner, pertanyaanKuesioner, evaluasiMahasiswa, jawabanEvaluasi } from "./evaluasi";
import { notifikasi, logAktivitas } from "./system";

export const prodiRelations = relations(prodi, ({ many }) => ({
  users: many(user),
  mataKuliah: many(mataKuliah),
}));

export const periodeAkademikRelations = relations(periodeAkademik, ({ many }) => ({
  kelas: many(kelas),
  periodeAudit: many(periodeAudit),
}));

export const userRelations = relations(user, ({ one, many }) => ({
  prodi: one(prodi, { fields: [user.prodiId], references: [prodi.id] }),
  kelasDiampu: many(kelas),
  pendaftaran: many(pendaftaranKelas),
  auditDilakukan: many(audit),
  notifikasi: many(notifikasi),
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const mataKuliahRelations = relations(mataKuliah, ({ one, many }) => ({
  prodi: one(prodi, { fields: [mataKuliah.prodiId], references: [prodi.id] }),
  kelas: many(kelas),
}));

export const kelasRelations = relations(kelas, ({ one, many }) => ({
  mataKuliah: one(mataKuliah, { fields: [kelas.mataKuliahId], references: [mataKuliah.id] }),
  periodeAkademik: one(periodeAkademik, {
    fields: [kelas.periodeAkademikId],
    references: [periodeAkademik.id],
  }),
  dosen: one(user, { fields: [kelas.dosenId], references: [user.id] }),
  pendaftaran: many(pendaftaranKelas),
  audits: many(audit),
  bukti: many(bukti),
  evaluasi: many(evaluasiMahasiswa),
}));

export const pendaftaranKelasRelations = relations(pendaftaranKelas, ({ one }) => ({
  kelas: one(kelas, { fields: [pendaftaranKelas.kelasId], references: [kelas.id] }),
  mahasiswa: one(user, { fields: [pendaftaranKelas.mahasiswaId], references: [user.id] }),
}));

export const standarMutuRelations = relations(standarMutu, ({ many }) => ({
  instrumen: many(instrumen),
}));

export const instrumenRelations = relations(instrumen, ({ one, many }) => ({
  standar: one(standarMutu, { fields: [instrumen.standarId], references: [standarMutu.id] }),
  auditItems: many(auditItem),
  bukti: many(bukti),
}));

export const periodeAuditRelations = relations(periodeAudit, ({ one, many }) => ({
  periodeAkademik: one(periodeAkademik, {
    fields: [periodeAudit.periodeAkademikId],
    references: [periodeAkademik.id],
  }),
  pembuat: one(user, { fields: [periodeAudit.dibuatOleh], references: [user.id] }),
  audits: many(audit),
  kuesioner: many(kuesioner),
}));

export const auditRelations = relations(audit, ({ one, many }) => ({
  periodeAudit: one(periodeAudit, {
    fields: [audit.periodeAuditId],
    references: [periodeAudit.id],
  }),
  kelas: one(kelas, { fields: [audit.kelasId], references: [kelas.id] }),
  auditor: one(user, { fields: [audit.auditorId], references: [user.id] }),
  items: many(auditItem),
  temuan: many(temuan),
}));

export const auditItemRelations = relations(auditItem, ({ one, many }) => ({
  audit: one(audit, { fields: [auditItem.auditId], references: [audit.id] }),
  instrumen: one(instrumen, { fields: [auditItem.instrumenId], references: [instrumen.id] }),
  penilai: one(user, { fields: [auditItem.dinilaiOleh], references: [user.id] }),
  bukti: many(bukti),
  temuan: many(temuan),
}));

export const buktiRelations = relations(bukti, ({ one }) => ({
  kelas: one(kelas, { fields: [bukti.kelasId], references: [kelas.id] }),
  instrumen: one(instrumen, { fields: [bukti.instrumenId], references: [instrumen.id] }),
  auditItem: one(auditItem, { fields: [bukti.auditItemId], references: [auditItem.id] }),
  pengunggah: one(user, { fields: [bukti.diunggahOleh], references: [user.id] }),
}));

export const temuanRelations = relations(temuan, ({ one, many }) => ({
  audit: one(audit, { fields: [temuan.auditId], references: [audit.id] }),
  auditItem: one(auditItem, { fields: [temuan.auditItemId], references: [auditItem.id] }),
  pembuat: one(user, { fields: [temuan.dibuatOleh], references: [user.id] }),
  tindakan: many(tindakanKorektif),
}));

export const tindakanKorektifRelations = relations(tindakanKorektif, ({ one, many }) => ({
  temuan: one(temuan, { fields: [tindakanKorektif.temuanId], references: [temuan.id] }),
  penanggungJawab: one(user, {
    fields: [tindakanKorektif.penanggungJawabId],
    references: [user.id],
  }),
  verifikasi: many(verifikasi),
}));

export const verifikasiRelations = relations(verifikasi, ({ one }) => ({
  tindakan: one(tindakanKorektif, {
    fields: [verifikasi.tindakanId],
    references: [tindakanKorektif.id],
  }),
  verifikator: one(user, { fields: [verifikasi.verifikatorId], references: [user.id] }),
}));

export const kuesionerRelations = relations(kuesioner, ({ one, many }) => ({
  periodeAudit: one(periodeAudit, {
    fields: [kuesioner.periodeAuditId],
    references: [periodeAudit.id],
  }),
  pertanyaan: many(pertanyaanKuesioner),
  evaluasi: many(evaluasiMahasiswa),
}));

export const pertanyaanKuesionerRelations = relations(pertanyaanKuesioner, ({ one, many }) => ({
  kuesioner: one(kuesioner, {
    fields: [pertanyaanKuesioner.kuesionerId],
    references: [kuesioner.id],
  }),
  jawaban: many(jawabanEvaluasi),
}));

export const evaluasiMahasiswaRelations = relations(evaluasiMahasiswa, ({ one, many }) => ({
  kuesioner: one(kuesioner, {
    fields: [evaluasiMahasiswa.kuesionerId],
    references: [kuesioner.id],
  }),
  kelas: one(kelas, { fields: [evaluasiMahasiswa.kelasId], references: [kelas.id] }),
  mahasiswa: one(user, { fields: [evaluasiMahasiswa.mahasiswaId], references: [user.id] }),
  jawaban: many(jawabanEvaluasi),
}));

export const jawabanEvaluasiRelations = relations(jawabanEvaluasi, ({ one }) => ({
  evaluasi: one(evaluasiMahasiswa, {
    fields: [jawabanEvaluasi.evaluasiId],
    references: [evaluasiMahasiswa.id],
  }),
  pertanyaan: one(pertanyaanKuesioner, {
    fields: [jawabanEvaluasi.pertanyaanId],
    references: [pertanyaanKuesioner.id],
  }),
}));

export const notifikasiRelations = relations(notifikasi, ({ one }) => ({
  user: one(user, { fields: [notifikasi.userId], references: [user.id] }),
}));

export const logAktivitasRelations = relations(logAktivitas, ({ one }) => ({
  user: one(user, { fields: [logAktivitas.userId], references: [user.id] }),
}));

