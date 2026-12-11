
"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  ClipboardCheck,
  AlertCircle,
  Send,
  CheckCircle2,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import {
  completeAuditAction,
} from "@/app/dashboard/auditor/action";

import type { AuditData } from "./audit";

import {
  formatDate,
  getProgress,
} from "./shared/audit-utils";

import { AuditStatus } from "./shared/audit-status";
import { AuditChecklist } from "./audit-checklist";
import { AuditFindings } from "./audit-findings";

type Props = {
  audit: AuditData;
};

export function AuditCard({ audit }: Props) {
  const [isPending, startTransition] = useTransition();

  const progress = getProgress(audit);

  const editable = ["dijadwalkan", "berjalan"].includes(
    audit.status,
  );

  const openFindings = audit.temuan.filter(
    (finding) => finding.status !== "ditutup",
  ).length;

  function handleComplete() {
    if (progress.completed !== progress.total) {
      toast.error("Masih ada instrumen yang belum dinilai.");
      return;
    }

    if (
      !window.confirm(
        "Kirim hasil audit untuk ditinjau? Checklist tidak dapat diubah setelah dikirim.",
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await completeAuditAction({
        auditId: audit.id,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      window.location.reload();
    });
  }

  return (
    <article className="overflow-hidden border bg-card">
      {/* HEADER */}
      <div className="border-b p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">
                {audit.kodeMataKuliah}
              </span>

              <AuditStatus status={audit.status} />
            </div>

            <h3 className="mt-2 text-lg font-semibold tracking-tight">
              {audit.namaMataKuliah}
            </h3>

            <p className="mt-1 text-sm text-muted-foreground">
              {audit.namaKelas} · {audit.tahunAkademik} ·{" "}
              {audit.semesterAkademik}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CalendarDays className="size-4" />
            <span>
              {formatDate(audit.tanggalAudit)}
            </span>
          </div>
        </div>

        {/* ACADEMIC INFORMATION */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 border bg-muted/20 p-3">
            <GraduationCap className="mt-0.5 size-4 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                Dosen penanggung jawab
              </p>
              <p className="mt-1 text-sm font-medium">
                {audit.dosenNama}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 border bg-muted/20 p-3">
            <BookOpen className="mt-0.5 size-4 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                Periode audit
              </p>
              <p className="mt-1 text-sm font-medium">
                {audit.namaPeriodeAudit}
              </p>
            </div>
          </div>
        </div>

        {/* PROGRESS */}
        <div className="mt-5 border p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">
                Progres pemeriksaan
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {progress.completed} dari {progress.total} instrumen telah dinilai
              </p>
            </div>

            <div className="flex items-center gap-5">
              <div>
                <p className="text-xs text-muted-foreground">
                  Skor sementara
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {audit.skor === null
                    ? "—"
                    : `${audit.skor.toFixed(2)}%`}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">
                  Temuan terbuka
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {openFindings}
                </p>
              </div>

              <p className="text-xl font-semibold tabular-nums">
                {progress.percentage}%
              </p>
            </div>
          </div>

          <div
            className="mt-4 h-2 overflow-hidden bg-muted"
            role="progressbar"
            aria-valuenow={progress.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progres pemeriksaan"
          >
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* CHECKLIST */}
      <section className="border-b">
        <div className="flex items-center justify-between px-5 py-4 sm:px-6">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <ClipboardCheck className="size-4" />
              Checklist pemeriksaan
            </h4>
            <p className="mt-1 text-xs text-muted-foreground">
              Penilaian berdasarkan instrumen standar mutu.
            </p>
          </div>
        </div>

        <AuditChecklist
          auditId={audit.id}
          items={audit.items}
          editable={editable}
        />
      </section>

      {/* FINDINGS */}
      <section className="border-b">
        <div className="flex items-center justify-between px-5 py-4 sm:px-6">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <AlertCircle className="size-4" />
              Temuan audit
            </h4>
            <p className="mt-1 text-xs text-muted-foreground">
              Ketidaksesuaian dan rekomendasi tindakan perbaikan.
            </p>
          </div>

          <span className="border px-2 py-1 text-xs font-medium">
            {audit.temuan.length} temuan
          </span>
        </div>

        <AuditFindings
          auditId={audit.id}
          findings={audit.temuan}
          editable={editable}
        />
      </section>

      {/* FOOTER */}
      {editable ? (
        <div className="flex flex-col gap-3 bg-muted/20 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="max-w-lg text-xs text-muted-foreground">
            Pastikan seluruh instrumen sudah dinilai dan bukti wajib tersedia sebelum mengirim hasil audit.
          </p>

          <Button
            onClick={handleComplete}
            isDisabled={
              isPending ||
              progress.completed !== progress.total
            }
          >
            <Send className="mr-2 size-4" />
            {isPending ? "Mengirim..." : "Kirim hasil audit"}
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 bg-muted/20 px-5 py-4 text-xs text-muted-foreground">
          <CheckCircle2 className="size-4" />
          Audit sudah dikirim atau tidak lagi dapat diedit.
        </div>
      )}
    </article>
  );
}
