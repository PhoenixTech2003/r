"use client";

import { useSyncExternalStore } from "react";

let onlineState = typeof navigator === "undefined" ? true : navigator.onLine;
const listeners = new Set<() => void>();
let initialized = false;

function init() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  onlineState = navigator.onLine;
  window.addEventListener("online", () => {
    onlineState = true;
    listeners.forEach((l) => l());
  });
  window.addEventListener("offline", () => {
    onlineState = false;
    listeners.forEach((l) => l());
  });
}

function subscribe(callback: () => void) {
  init();
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot() {
  init();
  return onlineState;
}

export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
