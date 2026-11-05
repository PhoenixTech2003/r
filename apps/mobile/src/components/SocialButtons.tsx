import { useState } from "react";
import { Platform, View } from "react-native";
import { authClient } from "@/lib/auth-client";
import { GoogleLogo } from "./GoogleLogo";
import { Button } from "./ui";
import { showDialog } from "./Dialog";

export function SocialButtons() {
  const [busy, setBusy] = useState<"apple" | "google" | null>(null);
  const go = async (provider: "apple" | "google") => {
    setBusy(provider);
    try {
      const { error } = await authClient.signIn.social({ provider, callbackURL: "/" });
      if (error) showDialog("Couldn't sign you in", error.message ?? "Try again.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <View style={{ gap: 10 }}>
      {Platform.OS === "ios" ? (
        <Button title="Continue with Apple" kind="outline" loading={busy === "apple"} onPress={() => go("apple")} />
      ) : null}
      <Button title="Continue with Google" kind="outline" leading={<GoogleLogo />} loading={busy === "google"} onPress={() => go("google")} />
    </View>
  );
}
