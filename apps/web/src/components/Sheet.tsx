"use client";

import { useEffect, type ReactNode } from "react";
import { useColors } from "@/theme/ThemeProvider";

export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const c = useColors();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="fixed inset-0 cursor-default"
        style={{ backgroundColor: "rgba(30,13,22,0.55)" }}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="r-slide-up relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col gap-3.5 overflow-y-auto rounded-t-[28px] p-5 pt-3 pb-[max(env(safe-area-inset-bottom,0px),20px)] shadow-2xl sm:rounded-[28px] sm:pb-5"
        style={{ backgroundColor: c.bg }}
      >
        <div className="mx-auto h-[5px] w-10 rounded-full sm:hidden" style={{ backgroundColor: c.rule }} />
        {children}
      </div>
    </div>
  );
}
