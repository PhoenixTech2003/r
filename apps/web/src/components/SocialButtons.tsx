"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { showDialog } from "./Dialog";
import { GoogleLogo } from "./Icon";
import { Button } from "./ui";

const appleWebEnabled = process.env.NEXT_PUBLIC_APPLE_WEB_SIGNIN === "1";

export function SocialButtons() {
  const [busy, setBusy] = useState<"apple" | "google" | null>(null);

  const go = async (provider: "apple" | "google") => {
    setBusy(provider);
    try {
      const callbackURL = typeof window !== "undefined" ? `${window.location.origin}/` : "/";
      const { error } = await authClient.signIn.social({ provider, callbackURL });
      if (error) showDialog("Couldn't sign you in", error.message ?? "Try again.");
    } catch {
      showDialog("Couldn't sign you in", "Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {appleWebEnabled ? (
        <Button
          title="Continue with Apple"
          kind="outline"
          loading={busy === "apple"}
          onPress={() => void go("apple")}
        />
      ) : null}
      <Button
        title="Continue with Google"
        kind="outline"
        leading={<GoogleLogo />}
        loading={busy === "google"}
        onPress={() => void go("google")}
      />
    </div>
  );
}
