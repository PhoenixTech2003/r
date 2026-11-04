import { usePresence } from "@convex-dev/presence/react-native";
import { useMutation } from "convex/react";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { api, type Id } from "@/lib/api";

const APP_ROOM = "app";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

type PushData =
  | { type: "friendRequest" }
  | { type: "friendAccepted" | "friendOnline"; userId: string }
  | { type: "roomInvite" | "roomOpened" | "mention" | "nowHost"; roomId: string };

function openFromNotification(data: unknown) {
  if (!data || typeof data !== "object" || !("type" in data)) return;
  const d = data as PushData;
  switch (d.type) {
    case "friendRequest":
      router.push("/(tabs)/alerts");
      break;
    case "friendAccepted":
    case "friendOnline":
      router.push({ pathname: "/friend/[id]", params: { id: d.userId } });
      break;
    case "roomInvite":
    case "roomOpened":
    case "mention":
    case "nowHost":
      router.push({ pathname: "/room/[id]", params: { id: d.roomId } });
      break;
  }
}

async function getPushToken(): Promise<string | null> {
  if (!Device.isDevice) return null;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      // eslint-disable-next-line import/namespace -- AndroidImportance is exported; the rule misreads the re-export.
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const existing = await Notifications.getPermissionsAsync();
  let granted = existing.granted;
  if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return null;
  const projectId =
    (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) return null;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

/** Presence, push registration and notification taps for a signed-in person. */
export function SignedInServices({ profileId }: { profileId: Id<"profiles"> }) {
  usePresence(api.presence, APP_ROOM, profileId);
  const register = useMutation(api.notify.registerPushToken);

  useEffect(() => {
    getPushToken()
      .then((token) => {
        if (token && (Platform.OS === "ios" || Platform.OS === "android")) {
          return register({ token, platform: Platform.OS });
        }
      })
      .catch((err) => console.warn("Push registration failed", err));
  }, [register]);

  useEffect(() => {
    const last = Notifications.getLastNotificationResponse();
    if (last) openFromNotification(last.notification.request.content.data);
    const sub = Notifications.addNotificationResponseReceivedListener((r) =>
      openFromNotification(r.notification.request.content.data),
    );
    return () => sub.remove();
  }, []);

  return null;
}
