import { useEffect, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const USAGE_KEY = "bbc_tab_banner_usage_ms";
const UNLOCK_KEY = "bbc_tab_banner_unlocked";
const LIMIT_MS = 5 * 60 * 1000;

/**
 * First-time gate for the Home / Friends banner.
 * Usage is cumulative and pauses in the background. Once it reaches 5 minutes,
 * the banner stays allowed on later launches. Power users are filtered elsewhere.
 */
export function useTabBannerUnlocked(): boolean {
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    let alive = true;
    let done = false;
    let stored = 0;
    let sessionStart: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const elapsed = () =>
      stored + (sessionStart ? Math.max(0, Date.now() - sessionStart) : 0);

    const persistUsage = () => {
      if (sessionStart) {
        stored += Math.max(0, Date.now() - sessionStart);
        sessionStart = Date.now();
      }
      AsyncStorage.setItem(USAGE_KEY, String(stored)).catch(() => undefined);
    };

    const unlock = () => {
      if (!alive || done) return;
      done = true;
      setUnlocked(true);
      persistUsage();
      AsyncStorage.setItem(UNLOCK_KEY, "1").catch(() => undefined);
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const arm = () => {
      if (done) return;
      if (timer) clearTimeout(timer);
      const left = LIMIT_MS - elapsed();
      if (left <= 0) {
        unlock();
        return;
      }
      timer = setTimeout(unlock, left);
    };

    const onChange = (state: string) => {
      if (done) return;
      if (state === "active") {
        sessionStart = Date.now();
        arm();
        return;
      }
      if (!sessionStart) return;
      stored += Math.max(0, Date.now() - sessionStart);
      sessionStart = null;
      AsyncStorage.setItem(USAGE_KEY, String(stored)).catch(() => undefined);
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    void (async () => {
      const flag = await AsyncStorage.getItem(UNLOCK_KEY);
      if (!alive) return;
      if (flag === "1") {
        done = true;
        setUnlocked(true);
        return;
      }
      const raw = await AsyncStorage.getItem(USAGE_KEY);
      if (!alive || done) return;
      stored = Number(raw) || 0;
      if (AppState.currentState === "active") sessionStart = Date.now();
      arm();
    })();

    const sub = AppState.addEventListener("change", onChange);
    return () => {
      alive = false;
      if (!done) persistUsage();
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return unlocked;
}
