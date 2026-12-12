import { useEffect, useState } from "react";
import { requestTrackingPermissionsAsync } from "expo-tracking-transparency";
import mobileAds, { AdsConsent } from "react-native-google-mobile-ads";

let sdkStart: Promise<boolean> | null = null;
let prepareOnce: Promise<boolean> | null = null;

function startSdk(): Promise<boolean> {
  if (sdkStart) return sdkStart;
  let attempt!: Promise<boolean>;
  attempt = (async () => {
    const { canRequestAds } = await AdsConsent.getConsentInfo();
    if (!canRequestAds) return false;

    const gdprApplies = await AdsConsent.getGdprApplies();
    const purposeConsents = gdprApplies ? await AdsConsent.getPurposeConsents() : "";
    if (!gdprApplies || purposeConsents.startsWith("1")) {
      try {
        await requestTrackingPermissionsAsync();
      } catch {
        // Ads still load without the advertising identifier.
      }
    }

    await mobileAds().initialize();
    return true;
  })().then(
    (ok) => {
      if (!ok && sdkStart === attempt) sdkStart = null;
      return ok;
    },
    (error: unknown) => {
      if (sdkStart === attempt) sdkStart = null;
      throw error;
    },
  );
  sdkStart = attempt;
  return attempt;
}

async function run(): Promise<boolean> {
  const early = startSdk().catch(() => false);
  try {
    await AdsConsent.gatherConsent();
  } catch {
    // The SDK keeps consent from the previous session.
  }
  await early;
  return startSdk().catch(() => false);
}

export function prepareMobileAds(): Promise<boolean> {
  if (!prepareOnce) prepareOnce = run();
  return prepareOnce;
}

export function useAdsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    prepareMobileAds().then((ok) => {
      if (live) setReady(ok);
    });
    return () => {
      live = false;
    };
  }, []);
  return ready;
}
