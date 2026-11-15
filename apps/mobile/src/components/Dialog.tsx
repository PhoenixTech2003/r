import { usePathname } from "expo-router";
import { Fragment, useSyncExternalStore } from "react";
import { Modal, Pressable, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { errorMessage } from "@/lib/errors";
import { RoomTheme, useColors } from "@/theme/ThemeProvider";
import { Button, Text } from "./ui";

export type DialogAction = {
  label: string;
  /** `cancel` is also what the back button and tapping outside do. */
  kind?: "primary" | "secondary" | "destructive" | "cancel";
  onPress?: () => unknown;
};
type Dialog = { id: number; title: string; message?: string; actions: DialogAction[] };

// One dialog at a time; a dialog opened from another's button waits its turn.
let queue: Dialog[] = [];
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

/** The app's own replacement for `Alert.alert`. */
export function showDialog(title: string, message?: string, actions: DialogAction[] = [{ label: "OK" }]) {
  queue = [...queue, { id: nextId++, title, message, actions }];
  emit();
}

export function showError(title: string, error: unknown) {
  showDialog(title, errorMessage(error));
}

const KIND = { primary: "primary", secondary: "secondary", destructive: "danger", cancel: "ghost" } as const;

function DialogCard({ dialog }: { dialog: Dialog }) {
  const c = useColors();
  const cancel = dialog.actions.find((a) => a.kind === "cancel");
  const dismiss = () => {
    close(dialog.id);
    cancel?.onPress?.();
  };
  // Cancel always sits last, under the action it backs out of.
  const actions = [...dialog.actions.filter((a) => a !== cancel), ...(cancel ? [cancel] : [])];
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 24 }}>
      <Pressable
        accessibilityLabel="Close"
        onPress={dismiss}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(30,13,22,0.62)" }}
      />
      <Animated.View
        entering={ZoomIn.duration(160)}
        accessibilityViewIsModal
        accessibilityRole="alert"
        style={{ backgroundColor: c.card, borderRadius: 28, padding: 24, paddingBottom: 18, gap: 8 }}
      >
        <Text variant="heading">{dialog.title}</Text>
        {dialog.message ? <Text soft>{dialog.message}</Text> : null}
        <View style={{ gap: 8, marginTop: 14 }}>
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
        </View>
      </Animated.View>
    </View>
  );
}

/** Renders the open dialog. Mounted once, at the root; dark inside game rooms. */
export function DialogHost() {
  const dialog = useSyncExternalStore(subscribe, () => queue[0] ?? null);
  const inRoom = usePathname().startsWith("/room");
  if (!dialog) return null;
  const Theme = inRoom ? RoomTheme : Fragment;
  return (
    <Modal
      key={dialog.id}
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        const cancel = dialog.actions.find((a) => a.kind === "cancel");
        close(dialog.id);
        cancel?.onPress?.();
      }}
    >
      <Theme>
        <DialogCard dialog={dialog} />
      </Theme>
    </Modal>
  );
}
