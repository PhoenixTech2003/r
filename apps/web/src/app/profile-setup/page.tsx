"use client";

import { useMutation } from "convex/react";
import { useEffect, useState, type FormEvent } from "react";
import { AvatarPicker } from "@/components/AvatarPicker";
import { DateField } from "@/components/DateField";
import { AuthScreen } from "@/components/AuthScreen";
import { Button, Field, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/errors";
import { uploadImageBlob, type ProcessedAvatar } from "@/lib/upload";
import { useColors } from "@/theme/ThemeProvider";

export default function ProfileSetupPage() {
  const c = useColors();
  const create = useMutation(api.profiles.create);
  const uploadUrl = useMutation(api.profiles.generateAvatarUploadUrl);
  const [photo, setPhoto] = useState<ProcessedAvatar | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [birthDate, setBirthDate] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
    };
  }, [photo]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (birthDate === null) {
      setError("Choose your birth date.");
      return;
    }
    setBusy(true);
    try {
      const avatarId = photo
        ? await uploadImageBlob(await uploadUrl(), photo.blob, photo.mimeType)
        : undefined;
      await create({ name, username, birthDate, avatarId });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen>
      <Text variant="title" as="h1" className="mt-3">
        Set up your profile
      </Text>
      <AvatarPicker value={photo?.previewUrl ?? null} onChange={setPhoto} />
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col gap-5">
        <Field label="Display name" value={name} onChangeText={setName} autoComplete="name" />
        <Field
          label="Username"
          value={username}
          onChangeText={setUsername}
          helper="Friends find you by this."
          inputProps={{ autoCapitalize: "none", spellCheck: false }}
        />
        <DateField
          label="Birth date"
          value={birthDate}
          onChange={setBirthDate}
          placeholder="Choose your birth date"
          helper="Used only to check you're 18+ for 18+ mode. Never shown to anyone."
        />
        {error ? <Text color={c.accent}>{error}</Text> : null}
        <div className="mt-auto flex flex-col gap-2.5 pt-2">
          <Button
            type="submit"
            title="Continue"
            loading={busy}
            disabled={!name.trim() || !username.trim() || birthDate === null}
          />
          <Button title="Sign out" kind="ghost" onPress={() => void authClient.signOut()} />
        </div>
      </form>
    </AuthScreen>
  );
}
