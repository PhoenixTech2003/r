"use client";

import { usePathname } from "next/navigation";
import { Fragment, useEffect, useSyncExternalStore } from "react";
import { errorMessage } from "@/lib/errors";
import { RoomTheme, useColors } from "@/theme/ThemeProvider";
import { Button, Text } from "./ui";

export type DialogAction = {
  label: string;
  /** `cancel` is also what Escape and clicking outside do. */
  kind?: "primary" | "secondary" | "destructive" | "cancel";
  onPress?: () => unknown;
};

type DialogItem = { id: number; title: string; message?: string; actions: DialogAction[] };

let queue: DialogItem[] = [];
let nextId = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const close = (id: number) => {
  queue = queue.filter((d) => d.id !== id);
  emit();
};

export function showDialog(title: string, message?: string, actions: DialogAction[] = [{ label: "OK" }]) {
  queue = [...queue, { id: nextId++, title, message, actions }];
  emit();
}

export function showError(title: string, error: unknown) {
  showDialog(title, errorMessage(error));
}

const KIND = { primary: "primary", secondary: "secondary", destructive: "danger", cancel: "ghost" } as const;

function DialogCard({ dialog }: { dialog: DialogItem }) {
  const c = useColors();
  const cancel = dialog.actions.find((a) => a.kind === "cancel");
  const dismiss = () => {
    close(dialog.id);
    cancel?.onPress?.();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const actions = [...dialog.actions.filter((a) => a !== cancel), ...(cancel ? [cancel] : [])];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="Close"
        onClick={dismiss}
        className="fixed inset-0 cursor-default"
        style={{ backgroundColor: "rgba(30,13,22,0.62)" }}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`dialog-title-${dialog.id}`}
        className="r-zoom-in relative z-10 flex w-full max-w-sm flex-col gap-2 rounded-[28px] p-6 pb-[18px] shadow-2xl"
        style={{ backgroundColor: c.card }}
      >
        <Text variant="heading" as="h2">
          <span id={`dialog-title-${dialog.id}`}>{dialog.title}</span>
        </Text>
        {dialog.message ? <Text soft>{dialog.message}</Text> : null}
        <div className="mt-3.5 flex flex-col gap-2">
          {actions.map((a, i) => (
            <Button
              key={a.label}
              title={a.label}
              kind={KIND[a.kind ?? (i === 0 ? "primary" : "secondary")]}
              onPress={() => {
                close(dialog.id);
                a.onPress?.();
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Renders the active dialog. Mounted once at the root; dark inside game rooms. */
export function DialogHost() {
  const dialog = useSyncExternalStore(
    subscribe,
    () => queue[0] ?? null,
    () => null,
  );
  const pathname = usePathname();
  const inRoom = pathname?.startsWith("/room") ?? false;
  if (!dialog) return null;
  const Wrapper = inRoom ? RoomTheme : Fragment;
  return (
    <Wrapper>
      <DialogCard dialog={dialog} />
    </Wrapper>
  );
}
