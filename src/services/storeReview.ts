import { useEffect, useRef } from "react";
import { Alert, AppState, Linking, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as StoreReview from "expo-store-review";
import { useLocale } from "../i18n/LocaleContext";
import type { TranslationKey } from "../i18n";

const USAGE_KEY = "bbc_usage_ms";
const ASKED_KEY = "bbc_review_asked";
const NEXT_KEY = "bbc_review_next_ms";
const LIMIT_MS = 10 * 60 * 1000;
const TICK_MS = 15_000;
const WRITE_REVIEW_URL =
  "itms-apps://itunes.apple.com/app/viewContentsUserReviews/id6832878229?action=write-review";

type ReviewChoice = "now" | "later" | "never";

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

export function startStoreReviewWatch(ask: () => Promise<ReviewChoice>): () => void {
  if (Platform.OS !== "ios") return () => undefined;

  let cancelled = false;
  let ready = false;
  let asked = false;
  let asking = false;
  let stored = 0;
  let nextAt = LIMIT_MS;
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
    if (cancelled || !ready || asked || asking || total() < nextAt) return;
    asking = true;
    try {
      const choice = await ask();
      if (cancelled) return;
      if (choice === "never" || choice === "now") {
        asked = true;
        await AsyncStorage.setItem(ASKED_KEY, "1");
        if (choice === "now") await openStoreReview();
        return;
      }
      nextAt = total() + LIMIT_MS;
      await AsyncStorage.setItem(NEXT_KEY, String(nextAt));
    } catch {
      // Ask again on a later tick.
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
    const [ms, flag, next] = await AsyncStorage.multiGet([USAGE_KEY, ASKED_KEY, NEXT_KEY]);
    if (cancelled) return;
    const parsed = Number(ms[1]);
    const parsedNext = Number(next[1]);
    stored = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    nextAt = Number.isFinite(parsedNext) && parsedNext > 0 ? parsedNext : LIMIT_MS;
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
  const { t } = useLocale();
  const tRef = useRef(t);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    return startStoreReviewWatch(
      () =>
        new Promise((resolve) => {
          const translate = (key: TranslationKey) => tRef.current(key);
          Alert.alert(translate("rateTitle"), translate("rateBody"), [
            { text: translate("rateNow"), onPress: () => resolve("now") },
            { text: translate("rateLater"), onPress: () => resolve("later") },
            {
              text: translate("rateNever"),
              style: "destructive",
              onPress: () => resolve("never"),
            },
          ]);
        }),
    );
  }, []);

  return null;
}
