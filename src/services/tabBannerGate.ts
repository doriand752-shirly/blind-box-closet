import { useEffect, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const USAGE_KEY = "bbc_tab_banner_usage_ms";
const UNLOCK_KEY = "bbc_tab_banner_unlocked";
const LIMIT_MS = 5 * 60 * 1000;

/**
 * First-time gate for every ad surface.
 * Usage is cumulative and pauses in the background. Once it reaches 5 minutes,
 * ads stay allowed on later launches. Power users are filtered elsewhere.
 */
let unlocked = false;
let stored = 0;
let sessionStart: number | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let watchers = 0;
let hydrating: Promise<void> | null = null;
let appSub: { remove: () => void } | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function elapsed() {
  return stored + (sessionStart ? Math.max(0, Date.now() - sessionStart) : 0);
}

function persistUsage() {
  if (sessionStart) {
    stored += Math.max(0, Date.now() - sessionStart);
    sessionStart = Date.now();
  }
  AsyncStorage.setItem(USAGE_KEY, String(stored)).catch(() => undefined);
}

function clearTimer() {
  if (!timer) return;
  clearTimeout(timer);
  timer = null;
}

function unlock() {
  if (unlocked) return;
  unlocked = true;
  persistUsage();
  AsyncStorage.setItem(UNLOCK_KEY, "1").catch(() => undefined);
  clearTimer();
  emit();
}

function arm() {
  if (unlocked || watchers === 0) return;
  clearTimer();
  const left = LIMIT_MS - elapsed();
  if (left <= 0) {
    unlock();
    return;
  }
  timer = setTimeout(unlock, left);
}

function onChange(state: string) {
  if (unlocked || watchers === 0) return;
  if (state === "active") {
    sessionStart = Date.now();
    arm();
    return;
  }
  if (!sessionStart) return;
  stored += Math.max(0, Date.now() - sessionStart);
  sessionStart = null;
  AsyncStorage.setItem(USAGE_KEY, String(stored)).catch(() => undefined);
  clearTimer();
}

function hydrate(): Promise<void> {
  if (!hydrating) {
    hydrating = (async () => {
      const flag = await AsyncStorage.getItem(UNLOCK_KEY);
      if (flag === "1") {
        unlocked = true;
        emit();
        return;
      }
      const raw = await AsyncStorage.getItem(USAGE_KEY);
      stored = Number(raw) || 0;
    })();
  }
  return hydrating;
}

function beginWatch() {
  void hydrate().then(() => {
    if (watchers === 0 || unlocked) return;
    if (!appSub) appSub = AppState.addEventListener("change", onChange);
    if (AppState.currentState === "active") sessionStart = Date.now();
    arm();
  });
}

function endWatch() {
  if (!unlocked) persistUsage();
  sessionStart = null;
  clearTimer();
  appSub?.remove();
  appSub = null;
}

export function useAdsUnlocked(): boolean {
  const [value, setValue] = useState(unlocked);

  useEffect(() => {
    const sync = () => setValue(unlocked);
    listeners.add(sync);
    watchers += 1;
    if (watchers === 1) beginWatch();
    sync();
    return () => {
      listeners.delete(sync);
      watchers -= 1;
      if (watchers === 0) endWatch();
    };
  }, []);

  return value;
}

export function useTabBannerUnlocked(): boolean {
  return useAdsUnlocked();
}
