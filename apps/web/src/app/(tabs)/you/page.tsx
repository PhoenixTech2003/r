"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AvatarPicker } from "@/components/AvatarPicker";
import { showDialog, showError } from "@/components/Dialog";
import { IosInstallSheet } from "@/components/InstallPrompt";
import { Skeleton } from "@/components/Skeleton";
import { Button, Screen, Section, Segmented, Text, Toggle } from "@/components/ui";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import {
  applySwUpdate,
  checkForSwUpdate,
  clearAppBadge,
  getPushSupportState,
  installPromptStore,
  isIosSafariNeedingInstall,
  isStandalonePwa,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  type PushSupportState,
} from "@/lib/pwa";
import { uploadImageBlob } from "@/lib/upload";
import { useColors, useTheme, type Appearance } from "@/theme/ThemeProvider";

const noopSubscribe = () => () => {};

function useClientInstallState() {
  const standalone = useSyncExternalStore(noopSubscribe, isStandalonePwa, () => true);
  const iosNeedsInstall = useSyncExternalStore(noopSubscribe, isIosSafariNeedingInstall, () => false);
  const deferred = useSyncExternalStore(
    installPromptStore.subscribe,
    installPromptStore.getSnapshot,
    installPromptStore.getServerSnapshot,
  );
  return { standalone, iosNeedsInstall, deferred };
}

export default function YouPage() {
  const { appearance, setAppearance, colors: c } = useTheme();
  const me = useQuery(api.profiles.me);
  const blocked = useQuery(api.friends.blocked);
  const setAdult = useMutation(api.profiles.setAdultMode);
  const setNotifyOnline = useMutation(api.profiles.setNotifyFriendOnline);
  const update = useMutation(api.profiles.update);
  const uploadUrl = useMutation(api.profiles.generateAvatarUploadUrl);
  const registerWebPush = useMutation(api.notify.registerWebPushSubscription);
  const sendTestNotification = useAction(api.webPush.sendTestNotification);
  const unregisterWebPush = useMutation(api.notify.unregisterWebPushSubscription);

  const [savingPhoto, setSavingPhoto] = useState(false);
  const [pushState, setPushState] = useState<PushSupportState | "loading">("loading");
  const [pushBusy, setPushBusy] = useState<"enable" | "disable" | "test" | null>(null);
  const [testSent, setTestSent] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const { standalone, iosNeedsInstall, deferred } = useClientInstallState();

  const refreshPushState = useCallback(async () => {
    const res = await getPushSupportState();
    setPushState(res.state);
  }, []);

  useEffect(() => {
    let active = true;
    void getPushSupportState().then((res) => {
      if (active) setPushState(res.state);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!me) {
    return (
      <Screen withTabBar wide>
        <div className="flex flex-col gap-3.5" aria-label="Loading settings" role="status">
          <Text variant="title" as="h1" className="mb-1.5">
            Settings
          </Text>
          <Section>
            <div className="flex items-center gap-4">
              <Skeleton width={72} height={72} radius={36} />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton width="60%" height={20} />
                <Skeleton width="40%" height={14} />
              </div>
            </div>
          </Section>
          <Skeleton height={120} radius={22} />
          <Skeleton height={160} radius={22} />
        </div>
      </Screen>
    );
  }

  const toggleAdult = (on: boolean) => {
    if (!on) {
      void setAdult({ on }).catch((e) => showError("Couldn't change 18+ mode", e));
      return;
    }
    showDialog(
      "Turn on 18+ mode?",
      "This allows more intimate Romance & Intimacy questions. It's only used in games where everyone has it on.",
      [
        { label: "Cancel", kind: "cancel" },
        {
          label: "Turn on",
          onPress: () => void setAdult({ on: true }).catch((e) => showError("Couldn't turn on 18+ mode", e)),
        },
      ],
    );
  };

  const handleEnablePush = async () => {
    setPushBusy("enable");
    try {
      const sub = await subscribeToWebPush();
      await registerWebPush(sub);
      setPushState("subscribed");
    } catch (e) {
      showError("Couldn't enable notifications", e);
      await refreshPushState();
    } finally {
      setPushBusy(null);
    }
  };

  const handleTestPush = async () => {
    setPushBusy("test");
    setTestSent(false);
    try {
      const { state, subscription } = await getPushSupportState();
      if (!subscription) {
        setPushState(state);
        return;
      }
      const result = await sendTestNotification({ endpoint: subscription.endpoint });
      if (result === "sent") {
        setTestSent(true);
      } else if (result === "expired") {
        await subscription.unsubscribe();
        await refreshPushState();
        showDialog("Notifications need to be enabled again", "Enable push notifications on this device and try again.");
      } else {
        showDialog("Couldn’t send the test notification", "Please try again in a moment.");
      }
    } catch (e) {
      showError("Couldn’t send the test notification", e);
    } finally {
      setPushBusy(null);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy("disable");
    setTestSent(false);
    try {
      const endpoint = await unsubscribeFromWebPush();
      if (endpoint) {
        await unregisterWebPush({ endpoint });
      }
      await refreshPushState();
    } catch (e) {
      showError("Couldn't disable notifications", e);
    } finally {
      setPushBusy(null);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const endpoint = await unsubscribeFromWebPush();
      if (endpoint) {
        await unregisterWebPush({ endpoint });
      }
    } catch {
      // Best-effort push cleanup; always proceed with sign-out.
    } finally {
      clearAppBadge();
      try {
        await authClient.signOut();
      } finally {
        setSigningOut(false);
      }
    }
  };

  const showInstallRow = !standalone && (iosNeedsInstall || Boolean(deferred));

  return (
    <Screen withTabBar wide>
      <Text variant="title" as="h1">
        Settings
      </Text>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:gap-x-8 lg:gap-y-5">
        <div className="flex min-w-0 flex-col gap-5">
          <Section>
            <div className="flex items-center gap-4">
              <AvatarPicker
                size={72}
                value={me.avatarUrl}
                onChange={(img) => {
                  setSavingPhoto(true);
                  void (async () => {
                    try {
                      const avatarId = await uploadImageBlob(await uploadUrl(), img.blob, img.mimeType);
                      await update({ avatarId });
                    } catch (e) {
                      showError("Couldn't update your photo", e);
                    } finally {
                      URL.revokeObjectURL(img.previewUrl);
                      setSavingPhoto(false);
                    }
                  })();
                }}
              />
              <div className="min-w-0 flex-1">
                <Text variant="heading" as="div" className="truncate">
                  {me.name}
                </Text>
                <Text soft as="div" className="truncate">
                  @{me.username}
                </Text>
                {savingPhoto ? (
                  <Text variant="small" soft>
                    Saving photo…
                  </Text>
                ) : null}
              </div>
            </div>
          </Section>

          <Section title="Appearance">
            <Segmented<Appearance>
              value={appearance}
              onChange={setAppearance}
              options={[
                { value: "system", label: "Match device" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
            />
            <Text variant="small" soft>
              Game rooms are always dark.
            </Text>
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-span-2">
          <Section title="Notifications">
            {pushState === "needs-ios-install" ? (
              <div className="flex flex-col gap-2.5 rounded-2xl p-3.5" style={{ backgroundColor: c.surface }}>
                <Text variant="smallStrong">Add R to your Home Screen for push notifications</Text>
                <Text variant="small" soft>
                  On iPhone and iPad, Safari requires installing R to your Home Screen before push notifications can be enabled.
                </Text>
                <Button
                  small
                  kind="secondary"
                  title="How to install"
                  onPress={() => setIosGuideOpen(true)}
                  className="self-start"
                />
              </div>
            ) : pushState === "prompt" ? (
              <div className="flex flex-col gap-2.5 rounded-2xl p-3.5" style={{ backgroundColor: c.surface }}>
                <Text variant="smallStrong">Turn on push notifications</Text>
                <Text variant="small" soft>
                  Get notified about game invites, mentions, and friend requests on this device.
                </Text>
                <Button
                  small
                  title="Enable push notifications"
                  loading={pushBusy === "enable"}
                  onPress={() => void handleEnablePush()}
                  className="self-start"
                />
              </div>
            ) : pushState === "subscribed" ? (
              <div className="flex flex-col gap-2 rounded-2xl p-3.5" style={{ backgroundColor: c.surface }}>
                <Text variant="smallStrong">Push notifications are enabled on this device</Text>
                <div className="flex flex-wrap gap-2">
                  <Button
                    small
                    icon="bell"
                    title="Send test notification"
                    loading={pushBusy === "test"}
                    disabled={pushBusy !== null}
                    onPress={() => void handleTestPush()}
                  />
                  <Button
                    small
                    kind="outline"
                    title="Disable on this device"
                    loading={pushBusy === "disable"}
                    disabled={pushBusy !== null}
                    onPress={() => void handleDisablePush()}
                    style={{ borderColor: c.rule }}
                  />
                </div>
                {testSent ? (
                  <div role="status">
                    <Text variant="small" soft>
                      Test sent. Check your notifications. Sound follows your device settings.
                    </Text>
                  </div>
                ) : null}
              </div>
            ) : pushState === "denied" ? (
              <div className="flex flex-col gap-1 rounded-2xl p-3.5" style={{ backgroundColor: c.surface }}>
                <Text variant="smallStrong">Push notifications are blocked</Text>
                <Text variant="small" soft>
                  To turn them back on, allow notifications for R in your browser or iOS device settings, then reload.
                </Text>
              </div>
            ) : pushState === "unconfigured" ? (
              <Text variant="small" soft>
                Web push notifications aren’t configured on this deployment yet.
              </Text>
            ) : pushState === "unsupported" ? (
              <Text variant="small" soft>
                Push notifications aren’t supported in this browser.
              </Text>
            ) : null}

            <Toggle
              label="Friends coming online"
              description="Get a notification when a friend opens R."
              value={me.notifyFriendOnline}
              onChange={(on) =>
                void setNotifyOnline({ on }).catch((e) => showError("Couldn't update notification setting", e))
              }
            />
            <Text variant="small" soft>
              Invites, mentions and friend requests are always sent when push notifications are enabled.
            </Text>
          </Section>

          <Section title="18+ mode">
            <Toggle
              label="Allow 18+ questions"
              description={
                me.isAdult
                  ? "More intimate Romance & Intimacy questions. Only used in rooms where everyone has this on."
                  : "Only available if you're 18 or older."
              }
              value={me.adultModeOptIn}
              disabled={!me.isAdult}
              onChange={toggleAdult}
            />
          </Section>

          <AppVersion />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {showInstallRow ? (
            <button
              type="button"
              onClick={() => {
                if (iosNeedsInstall) {
                  setIosGuideOpen(true);
                } else {
                  void installPromptStore.prompt();
                }
              }}
              className="flex min-h-11 w-full cursor-pointer items-center justify-between px-1.5 py-2 text-left"
            >
              <Text variant="bodyStrong">Install app</Text>
              <Text variant="smallStrong" soft>
                {iosNeedsInstall ? "How to install" : "Install"}
              </Text>
            </button>
          ) : null}

          <Link
            href="/history"
            className="flex min-h-11 items-center justify-between px-1.5 py-2"
          >
            <Text variant="bodyStrong">Game history</Text>
          </Link>

          <Link
            href="/blocked"
            className="flex min-h-11 items-center justify-between px-1.5 py-2"
          >
            <Text variant="bodyStrong">Blocked people</Text>
            <Text soft>{blocked?.length ?? 0}</Text>
          </Link>

          <Button
            title="Sign out"
            kind="outline"
            loading={signingOut}
            disabled={signingOut}
            onPress={() => void handleSignOut()}
            style={{ borderColor: c.rule }}
          />
        </div>
      </div>
      <IosInstallSheet open={iosGuideOpen} onClose={() => setIosGuideOpen(false)} />
    </Screen>
  );
}

function AppVersion() {
  const c = useColors();
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    try {
      const ready = await checkForSwUpdate();
      if (ready) {
        showDialog("Update ready", "Reload now to use the latest version of R.", [
          { label: "Later", kind: "cancel" },
          { label: "Reload", onPress: () => applySwUpdate() },
        ]);
      } else {
        showDialog("You’re on the latest version");
      }
    } catch (e) {
      showError("Couldn't check for updates", e);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Section title="App version">
      <Text>Web PWA · v1.0.0</Text>
      <Button
        small
        kind="outline"
        title={checking ? "Checking…" : "Check for updates"}
        disabled={checking}
        onPress={() => void check()}
        style={{ borderColor: c.rule }}
      />
    </Section>
  );
}
