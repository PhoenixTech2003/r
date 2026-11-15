import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { OrDivider } from "@/components/OrDivider";
import { SocialButtons } from "@/components/SocialButtons";
import { Button, Field, Screen, Text, TopBar } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    setBusy(true);
    const { error: err } = await authClient.signIn.email({ email: email.trim(), password });
    setBusy(false);
    if (err) setError(err.message ?? "Check your email and password.");
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={{ gap: 20, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))} />
          <Text variant="title">Welcome back</Text>
          <SocialButtons />
          <OrDivider label="or use email" />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" error={error} />
          <View style={{ marginTop: "auto", gap: 12 }}>
            <Button title="Sign in" onPress={submit} loading={busy} disabled={!email || !password} />
            <Button title="Create an account instead" kind="ghost" onPress={() => router.replace("/sign-up")} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
