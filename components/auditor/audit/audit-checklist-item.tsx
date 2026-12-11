
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, Save, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { saveAuditItemAction } from "@/app/dashboard/auditor/audit/action";

import type {
  AuditItemData,
  HasilItem,
} from "./audit";

import { hasilOptions } from "./shared/audit-utils";

type HasilPenilaian = Exclude<HasilItem, "belum_dinilai">;

type AuditChecklistItemProps = {
  auditId: string;
  item: AuditItemData;
  number: number;
  editable: boolean;
};

export default function AuditChecklistItem({
  auditId,
  item,
  number,
  editable,
}: AuditChecklistItemProps) {
  const router = useRouter();

  const [hasil, setHasil] = useState<HasilPenilaian | null>(
    item.hasil === "belum_dinilai" ? null : item.hasil,
  );

  const [catatan, setCatatan] = useState(item.catatan ?? "");
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    if (!hasil) {
      toast.error("Pilih hasil penilaian terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const result = await saveAuditItemAction({
        auditId,
        auditItemId: item.id,
        hasil,
        catatan,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 border-b p-5 last:border-b-0">
      {/* Informasi instrumen */}
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-sm bg-muted text-xs font-semibold">
          {number}
        </span>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {item.kodeInstrumen}
            </span>

            <span className="text-xs text-muted-foreground">
              {item.kategoriInstrumen}
            </span>

            {item.wajibBukti && (
              <span className="rounded-sm border px-2 py-0.5 text-[10px] font-medium">
                Wajib bukti
              </span>
            )}
          </div>

          <p className="text-sm font-medium leading-relaxed">
            {item.pertanyaan}
          </p>

          {item.panduanBukti && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Panduan bukti: {item.panduanBukti}
            </p>
          )}
        </div>
      </div>

      {/* Hasil penilaian */}
      <div className="space-y-2">
        <Label className="text-xs">Hasil penilaian</Label>

        <div className="flex flex-wrap gap-2">
          {hasilOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={!editable || isPending}
                onClick={() => setHasil(option.value)}
                aria-pressed={hasil === option.value}
                className={`rounded-sm border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  hasil === option.value
                    ? "border-primary bg-primary/5 text-primary"
                    : "text-muted-foreground hover:bg-muted/50"
                }`}
              >
                {option.label}
              </button>
            ))}
        </div>

        {!hasil && (
          <p className="text-xs text-muted-foreground">
            Instrumen ini belum dinilai.
          </p>
        )}
      </div>

      {/* Catatan auditor */}
      <div className="space-y-2">
        <Label htmlFor={`note-${item.id}`} className="text-xs">
          Catatan auditor
        </Label>

        <Input
          id={`note-${item.id}`}
          value={catatan}
          onChange={(event) => setCatatan(event.target.value)}
          placeholder="Catatan hasil pemeriksaan..."
          maxLength={2000}
          disabled={!editable || isPending}
        />
      </div>

      {/* Bukti pendukung */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Bukti pendukung</Label>

          <span className="text-xs text-muted-foreground">
            {item.bukti.length} berkas
          </span>
        </div>

        {item.bukti.length > 0 ? (
          <div className="space-y-2">
            {item.bukti.map((file) => (
              <div
                key={file.id}
                className="flex items-center justify-between gap-3 rounded-sm border p-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="size-4 shrink-0 text-muted-foreground" />

                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">
                      {file.namaFile}
                    </p>

                    {file.keterangan && (
                      <p className="truncate text-xs text-muted-foreground">
                        {file.keterangan}
                      </p>
                    )}
                  </div>
                </div>

                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex shrink-0 items-center gap-1 text-xs text-primary hover:underline"
                >
                  Lihat
                  <ExternalLink className="size-3" />
                </a>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-sm border border-dashed p-3 text-xs text-muted-foreground">
            Belum ada bukti pendukung untuk instrumen ini.
          </p>
        )}

        {item.wajibBukti && item.bukti.length === 0 && (
          <p className="text-xs text-destructive">
            Instrumen ini membutuhkan bukti pendukung sebelum audit dapat dikirim.
          </p>
        )}
      </div>

      {/* Simpan */}
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleSave}
          isDisabled={!editable || isPending || !hasil}
        >
          <Save className="mr-2 size-4" />
          {isPending ? "Menyimpan..." : "Simpan penilaian"}
        </Button>
      </div>
    </div>
  );
}
