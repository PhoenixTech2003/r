import type { ReactNode } from "react";
import { TabBar } from "@/components/TabBar";

export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <TabBar />
    </>
  );
}
