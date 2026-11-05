import { useMutation } from "convex/react";
import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { AvatarPicker, type PickedImage } from "@/components/AvatarPicker";
import { DateField } from "@/components/DateField";
import { Button, Field, Screen, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { uploadImage } from "@/lib/upload";
import { authClient } from "@/lib/auth-client";

export default function ProfileSetup() {
  const create = useMutation(api.profiles.create);
  const uploadUrl = useMutation(api.profiles.generateAvatarUploadUrl);
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [birthDate, setBirthDate] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (birthDate === null) return setError("Choose your birth date.");
    setBusy(true);
    try {
      const avatarId = photo ? await uploadImage(await uploadUrl(), photo.uri, photo.mimeType) : undefined;
      await create({ name, username, birthDate, avatarId });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={{ gap: 20, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <Text variant="title" style={{ marginTop: 12 }}>
            Set up your profile
          </Text>
          <AvatarPicker value={photo?.uri ?? null} onChange={setPhoto} />
          <Field label="Display name" value={name} onChangeText={setName} autoComplete="name" />
          <Field
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            helper="Friends find you by this."
          />
          <DateField
            label="Birth date"
            value={birthDate}
            onChange={setBirthDate}
            placeholder="Choose your birth date"
            helper="Used only to check you're 18+ for 18+ mode. Never shown to anyone."
          />
          {error ? <Text color="#D6455F">{error}</Text> : null}
          <View style={{ marginTop: "auto", gap: 10 }}>
            <Button title="Continue" onPress={submit} loading={busy} disabled={!name || !username || birthDate === null} />
            <Button title="Sign out" kind="ghost" onPress={() => authClient.signOut()} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
