
"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

const filters = [
  { value: "semua", label: "Semua" },
  { value: "dijadwalkan", label: "Dijadwalkan" },
  { value: "berjalan", label: "Berjalan" },
  { value: "menunggu_review", label: "Menunggu review" },
  { value: "selesai", label: "Selesai" },
  { value: "dibatalkan", label: "Dibatalkan" },
];

type Props = {
  search: string;
  setSearch: (value: string) => void;
  filterStatus: string;
  setFilterStatus: (value: string) => void;
  total: number;
  filtered: number;
};

export function AuditFilters({
  search,
  setSearch,
  filterStatus,
  setFilterStatus,
  total,
  filtered,
}: Props) {
  return (
    <div className="space-y-4 border-b p-5">
      <div>
        <h2 className="font-semibold">Daftar penugasan audit</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Menampilkan {filtered} dari {total} penugasan.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari mata kuliah, kelas, atau dosen..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setFilterStatus(filter.value)}
              aria-pressed={filterStatus === filter.value}
              className={`border px-3 py-2 text-xs font-medium transition-colors ${
                filterStatus === filter.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
