"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { Icon, type IconName } from "./Icon";
import { Avatar } from "./ui";

type Tab = { href: string; label: string; icon: IconName };

const TABS: Tab[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/friends", label: "Friends", icon: "users" },
  { href: "/alerts", label: "Alerts", icon: "bell" },
  { href: "/you", label: "You", icon: "user" },
];

export function Navigation() {
  const pathname = usePathname();
  const me = useQuery(api.profiles.me);
  const invites = useQuery(api.rooms.myInvites);
  const requests = useQuery(api.friends.incoming);
  const alertCount = (invites?.length ?? 0) + (requests?.length ?? 0);
  const showTabs = TABS.some((t) => t.href === pathname);

  const renderTab = ({ href, label, icon }: Tab) => {
    const count = href === "/alerts" ? alertCount : 0;
    const profile = href === "/you";
    const placement = href === "/history" ? "max-lg:hidden" : profile ? "lg:order-2" : "";
    return (
      <Link
        key={href}
        href={href}
        aria-current={pathname === href ? "page" : undefined}
        aria-label={count ? `${label}, ${count} new` : label}
        className={`flex min-h-11 min-w-[56px] flex-col items-center justify-center gap-0.5 text-xs font-semibold text-(--r-text-soft) aria-[current=page]:text-(--r-text) lg:flex-row lg:gap-2 lg:rounded-full lg:px-4 lg:text-base lg:hover:bg-(--r-surface) lg:aria-[current=page]:bg-(--r-surface) ${placement}`}
      >
        <span className="relative inline-flex">
          <Icon name={icon} className={profile ? "lg:hidden" : ""} />
          {profile && me ? (
            <span className="hidden lg:flex">
              <Avatar id={me._id} name={me.name} url={me.avatarUrl} size={34} />
            </span>
          ) : null}
          {count > 0 ? (
            <span className="absolute -top-0.5 -right-1 h-2.5 w-2.5 rounded-full bg-(--r-highlight) lg:hidden" />
          ) : null}
        </span>
        {label}
        {count > 0 ? (
          <span className="hidden min-w-5 rounded-full bg-(--r-highlight) px-1.5 text-center text-sm text-[#4A1024] lg:block">
            {count}
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className={`fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg lg:sticky lg:top-0 lg:bottom-auto lg:max-w-none lg:border-b lg:border-(--r-rule) lg:bg-(--r-bg) ${showTabs ? "" : "max-lg:hidden"}`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-around rounded-t-[28px] bg-(--r-surface) px-3 pt-2.5 pb-[max(env(safe-area-inset-bottom,0px),12px)] shadow-lg lg:h-20 lg:justify-start lg:gap-2 lg:bg-transparent lg:px-10 lg:py-0 lg:shadow-none">
        <Link href="/home" aria-label="R" className="font-display mr-8 hidden text-5xl lg:block">R</Link>
        {TABS.slice(0, 2).map(renderTab)}
        {renderTab({ href: "/history", label: "History", icon: "deck" })}
        <Link
          href="/new-game"
          aria-label="Start a game"
          className="-mt-[18px] flex h-14 w-14 items-center justify-center gap-2 rounded-full bg-(--r-primary) text-(--r-on-primary) shadow-md transition-transform active:scale-95 lg:order-1 lg:mt-0 lg:ml-auto lg:h-11 lg:w-auto lg:px-5 lg:font-semibold lg:shadow-none lg:hover:opacity-85"
        >
          <Icon name="plus" size={26} className="lg:size-5" />
          <span className="hidden lg:inline">New game</span>
        </Link>
        {TABS.slice(2).map(renderTab)}
      </div>
    </nav>
  );
}
