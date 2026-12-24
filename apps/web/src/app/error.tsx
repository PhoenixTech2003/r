"use client";

import { useEffect } from "react";
import { ErrorFallback } from "@/components/AppShell";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error("Render error", error);
  }, [error]);
  return <ErrorFallback error={error} reset={reset} />;
}
