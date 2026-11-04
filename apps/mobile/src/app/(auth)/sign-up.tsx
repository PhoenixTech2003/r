import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { OrDivider } from "@/components/OrDivider";
import { SocialButtons } from "@/components/SocialButtons";
import { Button, Field, Screen, Text, TopBar } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function SignUp() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    setBusy(true);
    const { error: err } = await authClient.signUp.email({
      email: email.trim(),
      password,
      name: email.trim().split("@")[0] ?? "Friend",
    });
    setBusy(false);
    if (err) setError(err.message ?? "Couldn't create your account. Try again.");
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={{ gap: 20, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))} />
          <Text variant="title">Create your account</Text>
          <SocialButtons />
          <OrDivider label="or use email" />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            helper="At least 8 characters"
            error={error}
          />
          <View style={{ marginTop: "auto", gap: 12, alignItems: "stretch" }}>
            <Button title="Create account" onPress={submit} loading={busy} disabled={!email || !password} />
            <Button title="I already have an account" kind="ghost" onPress={() => router.replace("/sign-in")} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
