"use client";

import { Loading } from "@/components/ui";

/** AuthGate in AppShell redirects `/` to `/welcome`, `/profile-setup`, or `/home`. */
export default function IndexPage() {
  return <Loading />;
}
