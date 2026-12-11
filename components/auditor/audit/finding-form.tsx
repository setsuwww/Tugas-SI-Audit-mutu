import { createTemuanAction } from "@/app/dashboard/auditor/audit/action";
import { useState, useTransition } from "react";
import { KategoriTemuan } from "./audit";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export function FindingForm({ auditId }: { auditId: string }) {
  const router = useRouter();

  const [kategori, setKategori] =
    useState<KategoriTemuan>("minor");

  const [deskripsi, setDeskripsi] = useState("");
  const [akibat, setAkibat] = useState("");
  const [rekomendasi, setRekomendasi] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    startTransition(async () => {
      const result = await createTemuanAction({
        auditId,
        kategori,
        deskripsi,
        akibat,
        rekomendasi,
      });

      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);

      setDeskripsi("");
      setAkibat("");
      setRekomendasi("");

      router.refresh();
    });
  }

  const kategoriOptions = [
    { value: "mayor", label: "Mayor" },
    { value: "minor", label: "Minor" },
    { value: "observasi", label: "Observasi" },
  ] satisfies { value: KategoriTemuan; label: string }[];

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t p-5">
      <div>
        <h4 className="text-sm font-semibold">Catat temuan baru</h4>
        <p className="mt-1 text-xs text-muted-foreground">
          Temuan akan diteruskan kepada dosen penanggung jawab untuk
          ditindaklanjuti.
        </p>
      </div>

      <div>
        <Label className="text-xs">Kategori temuan</Label>

        <div className="mt-2 flex flex-wrap gap-2">
          {kategoriOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setKategori(option.value)}
              aria-pressed={kategori === option.value}
              className={`rounded-sm border px-3 py-2 text-xs font-medium ${
                kategori === option.value
                  ? "border-primary bg-primary/5 text-primary"
                  : "text-muted-foreground hover:bg-muted/50"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`finding-description-${auditId}`}>
          Deskripsi temuan
        </Label>

        <Input
          id={`finding-description-${auditId}`}
          value={deskripsi}
          onChange={(event) => setDeskripsi(event.target.value)}
          placeholder="Jelaskan kondisi atau ketidaksesuaian yang ditemukan..."
          maxLength={3000}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`finding-impact-${auditId}`}>
          Akibat atau dampak
        </Label>

        <Input
          id={`finding-impact-${auditId}`}
          value={akibat}
          onChange={(event) => setAkibat(event.target.value)}
          placeholder="Dampak dari kondisi tersebut (opsional)"
          maxLength={2000}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`finding-recommendation-${auditId}`}>
          Rekomendasi perbaikan
        </Label>

        <Input
          id={`finding-recommendation-${auditId}`}
          value={rekomendasi}
          onChange={(event) => setRekomendasi(event.target.value)}
          placeholder="Saran tindakan perbaikan (opsional)"
          maxLength={2000}
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="sm" isDisabled={isPending}>
          <Plus className="mr-2 size-4" />
          {isPending ? "Menyimpan..." : "Simpan temuan"}
        </Button>
      </div>
    </form>
  );
}
