import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import { Pool } from "@neondatabase/serverless";

function createMockDb(): NeonDatabase {
  const createChain = (): unknown => {
    const fn = () => createChain();
    return new Proxy(fn, {
      get(_, prop) {
        if (prop === "then") {
          return (resolve: (value: unknown[]) => unknown) => resolve([]);
        }
        if (prop === "catch" || prop === "finally") {
          return () => Promise.resolve([]);
        }
        if (prop === "execute") {
          return async () => ({ rows: [] });
        }
        return () => createChain();
      },
    });
  };

  const noOpQuery = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (d?: { data?: Record<string, unknown> }) => d?.data ?? {},
    update: async (d?: { data?: Record<string, unknown> }) => d?.data ?? {},
    delete: async () => ({}),
  };

  return new Proxy(
    {},
    {
      get(_, prop) {
        if (prop === "query") {
          return new Proxy({}, { get: () => noOpQuery });
        }
        if (prop === "transaction") {
          return async (cb: (tx: unknown) => unknown) => cb(createMockDb());
        }
        if (prop === "execute") {
          return async () => ({ rows: [] });
        }
        return () => createChain();
      },
    },
  ) as unknown as NeonDatabase;
}

let db: NeonDatabase;

try {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });
  db = drizzle({ client: pool });
} catch {
  console.warn("[AI Studio] Database not connected — using mock");
  db = createMockDb();
}

export { db };
