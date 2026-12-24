"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { useColors } from "@/theme/ThemeProvider";
import { Icon, type IconName } from "./Icon";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/friends", label: "Friends", icon: "users" },
  { href: "/alerts", label: "Alerts", icon: "bell" },
  { href: "/you", label: "You", icon: "user" },
];

export function TabBar() {
  const c = useColors();
  const pathname = usePathname();
  const invites = useQuery(api.rooms.myInvites);
  const requests = useQuery(api.friends.incoming);
  const alertCount = (invites?.length ?? 0) + (requests?.length ?? 0);

  const renderTab = (t: (typeof TABS)[number]) => {
    const active = pathname === t.href;
    return (
      <Link
        key={t.href}
        href={t.href}
        aria-current={active ? "page" : undefined}
        aria-label={t.href === "/alerts" && alertCount ? `${t.label}, ${alertCount} new` : t.label}
        className="flex min-h-11 min-w-[56px] flex-col items-center justify-center gap-0.5"
      >
        <span className="relative inline-flex">
          <Icon name={t.icon} color={active ? c.text : c.textSoft} />
          {t.href === "/alerts" && alertCount > 0 ? (
            <span
              className="absolute -top-0.5 -right-1 h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: c.highlight }}
            />
          ) : null}
        </span>
        <span
          className="text-[12px] leading-[16px] font-semibold"
          style={{ color: active ? c.text : c.textSoft }}
        >
          {t.label}
        </span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed right-0 bottom-0 left-0 z-20 mx-auto max-w-lg"
    >
      <div
        className="flex items-center justify-around rounded-t-[28px] px-3 pt-2.5 pb-[max(env(safe-area-inset-bottom,0px),12px)] shadow-lg"
        style={{ backgroundColor: c.surface }}
      >
        {TABS.slice(0, 2).map(renderTab)}
        <Link
          href="/new-game"
          aria-label="Start a game"
          className="-mt-[18px] flex h-14 w-14 items-center justify-center rounded-full shadow-md transition-transform active:scale-95"
          style={{ backgroundColor: c.primary }}
        >
          <Icon name="plus" size={26} color={c.onPrimary} />
        </Link>
        {TABS.slice(2).map(renderTab)}
      </div>
    </nav>
  );
}
