import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth/minimal";
import { components } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import authConfig from "./auth.config";

/** Better Auth runs inside Convex. It keeps its own user, session and account tables. */
export const authComponent = createClient<DataModel>(components.betterAuth);

const APP_SCHEME = "r://";

export const createAuth = (ctx: GenericCtx<DataModel>) =>
  betterAuth({
    trustedOrigins: [APP_SCHEME, "https://appleid.apple.com"],
    database: authComponent.adapter(ctx),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
    },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      },
      apple: {
        clientId: process.env.APPLE_CLIENT_ID ?? "",
        clientSecret: process.env.APPLE_CLIENT_SECRET ?? "",
        appBundleIdentifier: process.env.APPLE_APP_BUNDLE_IDENTIFIER,
      },
    },
    plugins: [expo(), convex({ authConfig })],
  });
