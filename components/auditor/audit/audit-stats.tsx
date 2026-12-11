
import {
  ClipboardList,
  Clock3,
  FileSearch,
  AlertCircle,
} from "lucide-react";

import type { AuditData } from "./audit";

type Props = {
  audits: AuditData[];
};

export function AuditStats({ audits }: Props) {
  const active = audits.filter((item) =>
    ["dijadwalkan", "berjalan"].includes(item.status),
  ).length;

  const waiting = audits.filter(
    (item) => item.status === "menunggu_review",
  ).length;

  const findings = audits.reduce(
    (total, item) =>
      total +
      item.temuan.filter((finding) => finding.status !== "ditutup").length,
    0,
  );

  const stats = [
    {
      label: "Total penugasan",
      value: audits.length,
      description: "Seluruh audit ditugaskan",
      icon: ClipboardList,
    },
    {
      label: "Perlu dikerjakan",
      value: active,
      description: "Audit aktif atau terjadwal",
      icon: Clock3,
    },
    {
      label: "Menunggu review",
      value: waiting,
      description: "Hasil menunggu pemeriksaan",
      icon: FileSearch,
    },
    {
      label: "Temuan terbuka",
      value: findings,
      description: "Belum selesai ditindaklanjuti",
      icon: AlertCircle,
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => (
        <div key={stat.label} className="border bg-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {stat.label}
            </p>
            <stat.icon className="size-4 text-muted-foreground" />
          </div>

          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {stat.value}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            {stat.description}
          </p>
        </div>
      ))}
    </div>
  );
}
