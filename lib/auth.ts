import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),

  emailAndPassword: {
    enabled: true,
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "mahasiswa",
        input: false,
      },
      nidnNim: {
        type: "string",
        required: false,
        input: false,
      },
      prodiId: {
        type: "string",
        required: false,
        input: false,
      },
      angkatan: {
        type: "number",
        required: false,
        input: false,
      },
      telepon: {
        type: "string",
        required: false,
        input: false,
      },
      aktif: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },
});
