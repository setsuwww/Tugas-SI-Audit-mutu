import crypto from "crypto";
import firebaseConfig from "@/firebase-applet-config.json";
import { getLocalStore, hashPassword, verifyPassword, type UserRole } from "./local-store";

export const SESSION_COOKIE_NAME = "sipmi_session";

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  return crypto
    .createHash("sha256")
    .update(`sipmi-session:${firebaseConfig.projectId}:${firebaseConfig.firestoreDatabaseId}`)
    .digest("hex");
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  nidnNim: string | null;
  prodiNama: string | null;
  aktif: boolean;
  emailVerified: boolean;
};

export type SessionData = {
  user: SessionUser;
  session: {
    id: string;
    userId: string;
    expiresAt: string;
  };
};

type TokenPayload = {
  uid: string;
  sid: string;
  exp: number;
};

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(userId: string): {
  token: string;
  expiresAt: Date;
} {
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7 hari
  const payload: TokenPayload = {
    uid: userId,
    sid: crypto.randomUUID(),
    exp: expiresAt.getTime(),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signPayload(payloadB64);
  return {
    token: `${payloadB64}.${signature}`,
    expiresAt,
  };
}

function parseSessionToken(token: string | undefined | null): TokenPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf-8"),
    ) as TokenPayload;
    if (!payload.uid || !payload.exp || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function getSessionFromCookieHeader(
  cookieHeader: string | null,
): SessionData | null {
  const token = extractCookieValue(cookieHeader, SESSION_COOKIE_NAME);
  const payload = parseSessionToken(token);
  if (!payload) return null;

  const store = getLocalStore();
  const found = store.users.find((u) => u.id === payload.uid && u.aktif);
  if (!found) return null;

  return {
    user: {
      id: found.id,
      name: found.name,
      email: found.email,
      role: found.role,
      nidnNim: found.nidnNim,
      prodiNama: found.prodiNama,
      aktif: found.aktif,
      emailVerified: true,
    },
    session: {
      id: payload.sid,
      userId: found.id,
      expiresAt: new Date(payload.exp).toISOString(),
    },
  };
}

export function authenticateUser(
  email: string,
  password: string,
): { user: SessionUser } | { error: string } {
  const normalized = email.trim().toLowerCase();
  const store = getLocalStore();
  const found = store.users.find((u) => u.email.toLowerCase() === normalized);

  if (!found || !verifyPassword(password, found.passwordHash)) {
    return { error: "Email atau password tidak valid." };
  }
  if (!found.aktif) {
    return { error: "Akun Anda sedang dinonaktifkan." };
  }

  return {
    user: {
      id: found.id,
      name: found.name,
      email: found.email,
      role: found.role,
      nidnNim: found.nidnNim,
      prodiNama: found.prodiNama,
      aktif: found.aktif,
      emailVerified: true,
    },
  };
}

export const auth = {
  api: {
    async getSession({
      headers,
    }: {
      headers: Headers;
    }): Promise<SessionData | null> {
      return getSessionFromCookieHeader(headers.get("cookie"));
    },
    async signUpEmail({
      body,
    }: {
      body: { name: string; email: string; password: string };
    }): Promise<{ user: SessionUser | null }> {
      const store = getLocalStore();
      const normalized = body.email.trim().toLowerCase();
      if (store.users.some((u) => u.email.toLowerCase() === normalized)) {
        return { user: null };
      }
      const newUser = {
        id: crypto.randomUUID(),
        name: body.name.trim(),
        email: normalized,
        passwordHash: hashPassword(body.password),
        role: "mahasiswa" as UserRole,
        nidnNim: null,
        prodiNama: null,
        aktif: true,
      };
      store.users.push(newUser);
      return {
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          nidnNim: newUser.nidnNim,
          prodiNama: newUser.prodiNama,
          aktif: newUser.aktif,
          emailVerified: true,
        },
      };
    },
  },
};
