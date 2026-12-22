import { NextResponse, type NextRequest } from "next/server";

import { getSessionFromCookieHeader } from "@/lib/auth";
import { getLocalStore } from "@/lib/local-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = getSessionFromCookieHeader(req.headers.get("cookie"));
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const store = getLocalStore();
  const bukti = store.bukti.find((item) => item.id === id);

  if (!bukti) {
    return NextResponse.json({ error: "Bukti tidak ditemukan." }, { status: 404 });
  }

  // Dosen hanya boleh mengunduh bukti dari kelas yang diampunya.
  if (session.user.role === "dosen") {
    const kelas = store.kelas.find((k) => k.id === bukti.kelasId);
    if (!kelas || kelas.dosenId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  if (bukti.isExternalLink) {
    return NextResponse.redirect(bukti.url);
  }

  const stored = store.fileBuffers.get(bukti.id);
  if (!stored) {
    return NextResponse.json(
      { error: "Berkas tidak tersedia di server." },
      { status: 404 },
    );
  }

  const safeName = bukti.namaFile.replace(/["\r\n]/g, "_");
  return new NextResponse(new Uint8Array(stored.buffer), {
    status: 200,
    headers: {
      "Content-Type": stored.mimeType || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
