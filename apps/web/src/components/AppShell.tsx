"use client";

import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { SignedInServices } from "@/hooks/SignedInServices";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { convex, isConvexConfigured } from "@/lib/convex";
import { installPromptStore, registerServiceWorker } from "@/lib/pwa";
import { ThemeProvider, useColors } from "@/theme/ThemeProvider";
import { DialogHost } from "./Dialog";
import { Navigation } from "./Navigation";
import { OfflineBanner } from "./OfflineBanner";
import { Button, Loading, Screen, Text } from "./ui";
import { UpdateBanner } from "./UpdateBanner";

const AUTH_ROUTES = new Set(["/welcome", "/sign-in", "/sign-up"]);
const NEXT_ROUTE_KEY = "r_post_auth_redirect";

function PwaBootstrap() {
  const router = useRouter();
  useEffect(() => {
    installPromptStore.init();
    registerServiceWorker((url) => {
      router.push(url);
    });
  }, [router]);
  return null;
}

function UnconfiguredNotice() {
  const c = useColors();
  return (
    <Screen className="justify-center">
      <div className="flex flex-col gap-3 rounded-[28px] p-6" style={{ backgroundColor: c.card }}>
        <Text variant="title" as="h1">Backend not configured</Text>
        <Text soft>
          Set <code>NEXT_PUBLIC_CONVEX_URL</code> and <code>NEXT_PUBLIC_CONVEX_SITE_URL</code> in{" "}
          <code>apps/web/.env.local</code> (or your Vercel project settings) to connect R to Convex.
        </Text>
      </div>
    </Screen>
  );
}

function AuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const { isAuthenticated, isLoading } = useConvexAuth();
  const profile = useQuery(api.profiles.me, isAuthenticated ? {} : "skip");

  const ready = !isLoading && (!isAuthenticated || profile !== undefined);
  const isAuthRoute = AUTH_ROUTES.has(pathname);
  const isProfileSetup = pathname === "/profile-setup";
  const isRoot = pathname === "/";

  useEffect(() => {
    if (!ready) return;

    if (!isAuthenticated) {
      if (!isAuthRoute) {
        if (!isRoot && !isProfileSetup) {
          try {
            window.sessionStorage.setItem(NEXT_ROUTE_KEY, pathname + window.location.search);
          } catch {
            // ignore
          }
        }
        router.replace("/welcome");
      }
      return;
    }

    if (!profile) {
      if (!isProfileSetup) router.replace("/profile-setup");
      return;
    }

    // Signed in with profile
    if (isRoot || isAuthRoute || isProfileSetup) {
      let target = "/home";
      try {
        const pending = window.sessionStorage.getItem(NEXT_ROUTE_KEY);
        if (pending && pending.startsWith("/") && !AUTH_ROUTES.has(pending)) {
          target = pending;
        }
        window.sessionStorage.removeItem(NEXT_ROUTE_KEY);
      } catch {
        // ignore
      }
      router.replace(target);
    }
  }, [ready, isAuthenticated, profile, isAuthRoute, isProfileSetup, isRoot, pathname, router]);

  const allowed =
    (!ready && isAuthRoute) ||
    (ready &&
      ((!isAuthenticated && isAuthRoute) ||
        (isAuthenticated && !profile && isProfileSetup) ||
        (isAuthenticated && Boolean(profile) && !isAuthRoute && !isProfileSetup && !isRoot)));

  const showNavigation = allowed && profile && !pathname.startsWith("/room/");

  // Always preserve the exact same tree shape around `children` so auth forms
  // never unmount/remount when the initial session check finishes.
  return (
    <>
      {ready && profile ? <SignedInServices profileId={profile._id} /> : null}
      <div className={showNavigation ? "lg:mx-auto lg:grid lg:max-w-[1520px] lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start lg:pl-6 xl:pl-8" : undefined}>
        {showNavigation ? <Navigation /> : null}
        {allowed ? children : <Loading />}
      </div>
    </>
  );
}

export function ErrorFallback({ reset }: { error: Error; reset: () => void }) {
  const c = useColors();
  return (
    <Screen className="justify-center">
      <div className="flex flex-col gap-4 rounded-[28px] p-6" style={{ backgroundColor: c.card }}>
        <Text variant="title">Something went wrong</Text>
        <Text soft>This screen hit an error. Try again, or reload the app.</Text>
        <div className="flex flex-col gap-2.5">
          <Button title="Try again" onPress={reset} />
          <Button kind="ghost" title="Reload app" onPress={() => window.location.reload()} />
        </div>
      </div>
    </Screen>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <PwaBootstrap />
      <OfflineBanner />
      {isConvexConfigured ? (
        <ConvexBetterAuthProvider client={convex} authClient={authClient}>
          <AuthGate>{children}</AuthGate>
        </ConvexBetterAuthProvider>
      ) : (
        <UnconfiguredNotice />
      )}
      <UpdateBanner />
      <DialogHost />
    </ThemeProvider>
  );
}
