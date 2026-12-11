
import {
  statusAuditLabel,
  statusTemuanLabel,
  getStatusClass,
} from "./audit-utils";

import type {
  StatusAudit,
  StatusTemuan,
} from "../../../auditor/audit/audit";

type Props = {
  status: StatusAudit | StatusTemuan | string;
};

export function AuditStatus({ status }: Props) {
  const label =
    status in statusAuditLabel
      ? statusAuditLabel[status as StatusAudit]
      : status in statusTemuanLabel
        ? statusTemuanLabel[status as StatusTemuan]
        : status;

  return (
    <span className={`inline-flex w-fit items-center rounded-sm border px-2.5 py-1 text-xs font-medium ${getStatusClass(status)}`}>
      {label}
    </span>
  );
}

export function FindingCategory({ category }: {
  category: string;
}) {
  const labels: Record<string, string> = {
    mayor: "Mayor",
    minor: "Minor",
    observasi: "Observasi",
  };

  return (
    <span
      className={`inline-flex rounded-sm border px-2.5 py-1 text-xs font-medium ${getStatusClass(category)}`}
    >
      {labels[category] ?? category}
    </span>
  );
}
