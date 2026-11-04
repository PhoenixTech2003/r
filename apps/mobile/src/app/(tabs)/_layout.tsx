import { Tabs, router } from "expo-router";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "convex/react";
import { Icon, type IconName } from "@/components/Icon";
import { Text } from "@/components/ui";
import { api } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: "index", label: "Home", icon: "home" },
  { name: "friends", label: "Friends", icon: "users" },
  { name: "alerts", label: "Alerts", icon: "bell" },
  { name: "you", label: "You", icon: "user" },
];

function TabBar({
  state,
  navigateToTab,
}: {
  state: { index: number; routes: { name: string; key: string }[] };
  navigateToTab: (routeKey: string) => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const invites = useQuery(api.rooms.myInvites);
  const requests = useQuery(api.friends.incoming);
  const alertCount = (invites?.length ?? 0) + (requests?.length ?? 0);
  const active = state.routes[state.index]?.name;

  const tab = (t: (typeof TABS)[number]) => {
    const on = active === t.name;
    return (
      <Pressable
        key={t.name}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={t.name === "alerts" && alertCount ? `${t.label}, ${alertCount} new` : t.label}
        onPress={() => {
          const route = state.routes.find((r) => r.name === t.name);
          if (route) navigateToTab(route.key);
        }}
        style={{ alignItems: "center", gap: 2, minWidth: 56, minHeight: 44 }}
      >
        <View>
          <Icon name={t.icon} color={on ? c.text : c.textSoft} />
          {t.name === "alerts" && alertCount > 0 ? (
            <View style={{ position: "absolute", top: -2, right: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: c.highlight }} />
          ) : null}
        </View>
        <Text variant="label" color={on ? c.text : c.textSoft} style={{ fontSize: 12 }}>
          {t.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-around",
        alignItems: "center",
        backgroundColor: c.surface,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        paddingTop: 10,
        paddingBottom: Math.max(insets.bottom, 12),
        paddingHorizontal: 12,
      }}
    >
      {TABS.slice(0, 2).map(tab)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Start a game"
        onPress={() => router.push("/new-game")}
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: c.primary,
          alignItems: "center",
          justifyContent: "center",
          marginTop: -18,
        }}
      >
        <Icon name="plus" size={26} color={c.onPrimary} />
      </Pressable>
      {TABS.slice(2).map(tab)}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />
      ))}
    </Tabs>
  );
}
