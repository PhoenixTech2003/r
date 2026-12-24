"use client";

import { useRef, useState } from "react";
import { processAvatarFile, type ProcessedAvatar } from "@/lib/upload";
import { useColors } from "@/theme/ThemeProvider";
import { showError } from "./Dialog";
import { Icon } from "./Icon";
import { Spinner, Text } from "./ui";

export function AvatarPicker({
  value,
  onChange,
  size = 112,
}: {
  value: string | null;
  onChange: (img: ProcessedAvatar) => void;
  size?: number;
}) {
  const c = useColors();
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setProcessing(true);
    try {
      const processed = await processAvatarFile(file);
      onChange(processed);
    } catch (err) {
      showError("Couldn't use that photo", err);
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-hidden="true"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        aria-label={value ? "Change photo" : "Add photo"}
        onClick={() => inputRef.current?.click()}
        className="mx-auto flex shrink-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-full transition-opacity active:opacity-80"
        style={{
          width: size,
          height: size,
          border: value ? "none" : `2px dashed ${c.accent}`,
          backgroundColor: c.surface,
        }}
      >
        {processing ? (
          <Spinner color={c.text} />
        ) : value ? (
          <img src={value} alt="Profile photo" className="h-full w-full object-cover" />
        ) : (
          <>
            <Icon name="camera" size={26} color={c.text} />
            <Text variant="label">Add photo</Text>
          </>
        )}
      </button>
    </>
  );
}
