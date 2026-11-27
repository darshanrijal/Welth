import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";

import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db";

/**
 * The mobile app signs in through the browser, so only a standard Google Web
 * OAuth client is needed. Better Auth handles the authorization-code exchange.
 */
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const googleProvider =
  googleClientId && googleClientSecret
    ? { clientId: googleClientId, clientSecret: googleClientSecret }
    : null;

if (!googleProvider) {
  console.warn(
    "[auth] Google sign-in is disabled. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in apps/backend/.env",
  );
}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  plugins: [expo()],
  database: prismaAdapter(db, {
    provider: "postgresql", // or "mysql", "sqlite", ...etc
  }),
  socialProviders: googleProvider ? { google: googleProvider } : {},
  trustedOrigins: [
    "welth://",
    ...(process.env.NODE_ENV !== "production"
      ? ["exp://192.168.1.2:8081"]
      : []),
    process.env.BETTER_AUTH_URL!,
  ],
  user: {
    additionalFields: {
      isOnboardingComplete: {
        type: "boolean",
        defaultValue: false,
        input: false,
      },
      currency: {
        type: "string",
        defaultValue: "NPR",
        input: true,
      },
    },
  },
});
