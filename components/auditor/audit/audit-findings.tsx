
import { AlertCircle } from "lucide-react";

import type { TemuanData } from "./audit";

import { formatDate } from "./shared/audit-utils";
import {
  AuditStatus,
  FindingCategory,
} from "./shared/audit-status";
import { FindingForm } from "./finding-form";

export function AuditFindings({
  auditId,
  findings,
  editable,
}: {
  auditId: string;
  findings: TemuanData[];
  editable: boolean;
}) {
  return (
    <div>
      {findings.length > 0 ? (
        <div className="divide-y">
          {findings.map((finding) => (
            <article key={finding.id} className="p-5 sm:px-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-muted-foreground">
                    {finding.kode}
                  </p>

                  <h5 className="mt-1 text-sm font-medium leading-6">
                    {finding.deskripsi}
                  </h5>
                </div>

                <div className="flex flex-wrap gap-2">
                  <FindingCategory category={finding.kategori} />
                  <AuditStatus status={finding.status} />
                </div>
              </div>

              {(finding.akibat || finding.rekomendasi) && (
                <div className="mt-4 space-y-2 border-l-2 pl-3">
                  {finding.akibat && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      <strong>Akibat:</strong> {finding.akibat}
                    </p>
                  )}

                  {finding.rekomendasi && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      <strong>Rekomendasi:</strong> {finding.rekomendasi}
                    </p>
                  )}
                </div>
              )}

              <p className="mt-3 text-xs text-muted-foreground">
                Tenggat tindakan korektif: {formatDate(finding.tenggat)}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="px-5 py-8 text-center">
          <AlertCircle className="mx-auto size-6 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium">
            Belum ada temuan audit
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Temuan akan muncul di sini jika ditemukan ketidaksesuaian.
          </p>
        </div>
      )}

      {editable && <FindingForm auditId={auditId} />}
    </div>
  );
}
