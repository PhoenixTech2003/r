"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SocialButtons } from "@/components/SocialButtons";
import { AuthScreen } from "@/components/AuthScreen";
import { Button, Field, OrDivider, Text, TopBar } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function SignUpPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const mismatch =
    confirm !== password && confirm.length > 0 && (confirmTouched || confirm.length >= password.length);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim() || !password || busy) return;
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (confirm !== password) {
      setConfirmTouched(true);
      return;
    }
    setBusy(true);
    try {
      const trimmed = email.trim();
      const { error: err } = await authClient.signUp.email({
        email: trimmed,
        password,
        name: trimmed.split("@")[0] || "Friend",
      });
      if (err) setError(err.message ?? "Couldn't create your account. Try again.");
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen>
      <TopBar onBack={() => router.replace("/welcome")} />
      <Text variant="title" as="h1">
        Create your account
      </Text>
      <SocialButtons />
      <OrDivider label="or use email" />
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col gap-5">
        <Field
          label="Email"
          type="email"
          value={email}
          onChangeText={setEmail}
          autoComplete="email"
          inputProps={{ name: "email", inputMode: "email", autoCapitalize: "none", spellCheck: false }}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          inputProps={{ name: "new-password" }}
          helper="At least 8 characters"
          error={error}
        />
        <Field
          label="Confirm password"
          value={confirm}
          onChangeText={setConfirm}
          onBlur={() => setConfirmTouched(true)}
          secureTextEntry
          autoComplete="new-password"
          inputProps={{ name: "confirm-password" }}
          error={mismatch ? "Passwords don’t match." : null}
          helper={confirm && confirm === password ? "Passwords match." : undefined}
        />
        <div className="mt-auto flex flex-col gap-3 pt-2">
          <Button
            type="submit"
            title="Create account"
            loading={busy}
            disabled={!email.trim() || !password || confirm !== password}
          />
          <Button
            title="I already have an account"
            kind="ghost"
            onPress={() => router.replace("/sign-in")}
          />
        </div>
      </form>
    </AuthScreen>
  );
}
