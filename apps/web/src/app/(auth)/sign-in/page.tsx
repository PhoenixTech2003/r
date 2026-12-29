"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SocialButtons } from "@/components/SocialButtons";
import { AuthScreen } from "@/components/AuthScreen";
import { Button, Field, OrDivider, Text, TopBar } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim() || !password || busy) return;
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await authClient.signIn.email({ email: email.trim(), password });
      if (err) setError(err.message ?? "Check your email and password.");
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
        Welcome back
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
          autoComplete="current-password"
          inputProps={{ name: "password" }}
          error={error}
        />
        <div className="mt-auto flex flex-col gap-3 pt-2">
          <Button type="submit" title="Sign in" loading={busy} disabled={!email.trim() || !password} />
          <Button
            title="Create an account instead"
            kind="ghost"
            onPress={() => router.replace("/sign-up")}
          />
        </div>
      </form>
    </AuthScreen>
  );
}
