import { useEffect } from "react";
import { AppState, Linking, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as StoreReview from "expo-store-review";

const USAGE_KEY = "bbc_usage_ms";
const ASKED_KEY = "bbc_review_asked";
const LIMIT_MS = 10 * 60 * 1000;
const TICK_MS = 15_000;
const WRITE_REVIEW_URL =
  "itms-apps://itunes.apple.com/app/viewContentsUserReviews/id6832878229?action=write-review";

async function openStoreReview() {
  try {
    if ((await StoreReview.isAvailableAsync()) && (await StoreReview.hasAction())) {
      await StoreReview.requestReview();
      return;
    }
  } catch {
    // Fall through to the App Store page.
  }
  await Linking.openURL(WRITE_REVIEW_URL);
}

/** Admin test: show the native rating sheet immediately. */
export async function forceStoreReview() {
  await StoreReview.requestReview();
}

export function startStoreReviewWatch(): () => void {
  if (Platform.OS !== "ios") return () => undefined;

  let cancelled = false;
  let ready = false;
  let asked = false;
  let asking = false;
  let stored = 0;
  let sessionStart: number | null = null;

  const total = () => stored + (sessionStart ? Math.max(0, Date.now() - sessionStart) : 0);

  const persistUsage = async () => {
    if (sessionStart) {
      stored += Math.max(0, Date.now() - sessionStart);
      sessionStart = Date.now();
    }
    await AsyncStorage.setItem(USAGE_KEY, String(stored));
  };

  const maybeAsk = async () => {
    if (cancelled || !ready || asked || asking || total() < LIMIT_MS) return;
    asking = true;
    try {
      asked = true;
      await AsyncStorage.setItem(ASKED_KEY, "1");
      if (!cancelled) await openStoreReview();
    } catch {
      asked = false;
      await AsyncStorage.removeItem(ASKED_KEY);
    } finally {
      asking = false;
    }
  };

  const onChange = (state: string) => {
    if (state === "active") {
      sessionStart = Date.now();
      void maybeAsk();
      return;
    }
    if (!sessionStart) return;
    stored += Math.max(0, Date.now() - sessionStart);
    sessionStart = null;
    void AsyncStorage.setItem(USAGE_KEY, String(stored));
  };

  const sub = AppState.addEventListener("change", onChange);
  if (AppState.currentState === "active") sessionStart = Date.now();

  void (async () => {
    const [ms, flag] = await AsyncStorage.multiGet([USAGE_KEY, ASKED_KEY]);
    if (cancelled) return;
    const parsed = Number(ms[1]);
    stored = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    asked = flag[1] === "1";
    ready = true;
    await maybeAsk();
  })();

  const timer = setInterval(() => {
    if (AppState.currentState !== "active") return;
    void persistUsage().then(maybeAsk);
  }, TICK_MS);

  return () => {
    cancelled = true;
    sub.remove();
    clearInterval(timer);
    void persistUsage();
  };
}

export function StoreReviewPrompt() {
  useEffect(() => startStoreReviewWatch(), []);
  return null;
}
