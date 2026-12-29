"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { api } from "@/lib/api";
import { setAppBadge } from "@/lib/pwa";
import { Icon, type IconName } from "./Icon";
import { Avatar } from "./ui";

type Tab = { href: string; label: string; icon: IconName };

const TABS: Tab[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/friends", label: "Friends", icon: "users" },
  { href: "/history", label: "History", icon: "deck" },
  { href: "/alerts", label: "Alerts", icon: "bell" },
];

export function Navigation() {
  const pathname = usePathname();
  const me = useQuery(api.profiles.me);
  const invites = useQuery(api.rooms.myInvites);
  const requests = useQuery(api.friends.incoming);
  const alertCount = (invites?.length ?? 0) + (requests?.length ?? 0);
  const showTabs = pathname === "/you" || TABS.some(({ href }) => href !== "/history" && href === pathname);

  useEffect(() => {
    if (invites === undefined || requests === undefined) return;
    setAppBadge(alertCount);
  }, [invites, requests, alertCount]);

  return (
    <nav
      aria-label="Primary navigation"
      className={`primary-nav select-none [-webkit-touch-callout:none] ${showTabs ? "" : "max-lg:hidden"}`}
    >
      <Link href="/home" aria-label="R" className="font-display hidden shrink-0 self-center rounded-xl px-2 py-2 text-5xl lg:block">
        R
      </Link>
      {TABS.map(({ href, label, icon }) => {
        const count = href === "/alerts" ? alertCount : 0;
        return (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            aria-label={count ? `${label}, ${count} new` : label}
            className={`nav-item ${href === "/history" ? "max-lg:hidden" : ""} ${href === "/alerts" ? "max-lg:order-1" : ""}`}
          >
            <span className="relative inline-flex">
              <Icon name={icon} />
              {count > 0 ? (
                <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-(--r-highlight) xl:hidden" />
              ) : null}
            </span>
            {label}
            {count > 0 ? (
              <span className="ml-auto hidden min-w-5 rounded-full bg-(--r-highlight) px-1.5 text-center text-sm text-[#4A1024] xl:block">
                {count}
              </span>
            ) : null}
          </Link>
        );
      })}
      <Link
        href="/new-game"
        aria-label="Start a game"
        aria-current={["/new-game", "/new-puzzle", "/new-cards", "/custom-mix"].includes(pathname) ? "page" : undefined}
        className="-mt-[18px] flex size-14 shrink-0 items-center justify-center gap-2 rounded-full bg-(--r-primary) text-(--r-on-primary) shadow-md transition-transform active:scale-95 lg:mx-auto lg:my-2 lg:size-12 lg:shadow-none xl:w-full xl:font-semibold"
      >
        <Icon name="plus" size={26} className="xl:size-5" />
        <span className="hidden xl:inline">New game</span>
      </Link>
      <div className="max-lg:order-2 lg:shrink-0 lg:border-t lg:border-(--r-rule) lg:pt-3">
        <Link href="/you" aria-label="You" aria-current={pathname === "/you" ? "page" : undefined} className="nav-item">
          <Icon name="user" className="lg:hidden" />
          {me ? (
            <span className="hidden lg:flex">
              <Avatar id={me._id} name={me.name} url={me.avatarUrl} size={34} />
            </span>
          ) : null}
          <span className="xl:hidden">You</span>
          <span className="hidden min-w-0 xl:block">
            <span className="block truncate">{me?.name}</span>
            <span className="block truncate text-sm font-normal text-(--r-text-soft)">@{me?.username}</span>
          </span>
        </Link>
      </div>
    </nav>
  );
}
