
import type { AuditItemData } from "./audit";
import AuditChecklistItem from "./audit-checklist-item";

export function AuditChecklist({
  auditId,
  items,
  editable,
}: {
  auditId: string;
  items: AuditItemData[];
  editable: boolean;
}) {
  if (!items.length) {
    return (
      <div className="border-t px-5 py-10 text-center">
        <p className="text-sm font-medium">
          Belum ada instrumen audit
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Instrumen akan muncul setelah penugasan dikonfigurasi.
        </p>
      </div>
    );
  }

  return (
    <div>
      {items.map((item, index) => (
        <AuditChecklistItem
          key={item.id}
          auditId={auditId}
          item={item}
          number={index + 1}
          editable={editable}
        />
      ))}
    </div>
  );
}
