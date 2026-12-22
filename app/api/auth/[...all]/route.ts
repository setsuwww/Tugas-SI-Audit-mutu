import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  SESSION_COOKIE_NAME,
  authenticateUser,
  createSessionToken,
  getSessionFromCookieHeader,
} from "@/lib/auth";

const signInSchema = z.object({
  email: z.string().email("Masukkan email yang valid."),
  password: z.string().min(1, "Password wajib diisi."),
});

function isSecureRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.url.startsWith("https://");
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ all: string[] }> },
) {
  const { all } = await context.params;
  const path = all.join("/");

  if (path === "get-session") {
    const session = getSessionFromCookieHeader(req.headers.get("cookie"));
    return NextResponse.json(session, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ all: string[] }> },
) {
  const { all } = await context.params;
  const path = all.join("/");
  const secure = isSecureRequest(req);

  if (path === "sign-in/email") {
    const json = await req.json().catch(() => null);
    const parsed = signInSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data login tidak valid." },
        { status: 400 },
      );
    }

    const result = authenticateUser(parsed.data.email, parsed.data.password);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    const { token, expiresAt } = createSessionToken(result.user.id);
    const res = NextResponse.json(
      { user: result.user },
      { headers: { "Cache-Control": "no-store" } },
    );
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure,
      sameSite: secure ? "none" : "lax",
      partitioned: secure ? true : undefined,
      path: "/",
      expires: expiresAt,
    });
    return res;
  }

  if (path === "sign-out") {
    const res = NextResponse.json(
      { success: true },
      { headers: { "Cache-Control": "no-store" } },
    );
    res.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      secure,
      sameSite: secure ? "none" : "lax",
      partitioned: secure ? true : undefined,
      path: "/",
      maxAge: 0,
    });
    return res;
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
