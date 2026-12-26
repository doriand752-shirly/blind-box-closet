import { useEffect, useState } from "react";
import { requestTrackingPermissionsAsync } from "expo-tracking-transparency";
import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
} from "react-native-google-mobile-ads";

let sdkStart: Promise<boolean> | null = null;
let prepareOnce: Promise<boolean> | null = null;
let adsReady = false;
const listeners = new Set<(ready: boolean) => void>();

function setAdsReady(ready: boolean) {
  adsReady = ready;
  listeners.forEach((listener) => listener(ready));
}

function startSdk(): Promise<boolean> {
  if (sdkStart) return sdkStart;
  let attempt!: Promise<boolean>;
  attempt = (async () => {
    const { canRequestAds } = await AdsConsent.getConsentInfo();
    if (!canRequestAds) {
      setAdsReady(false);
      return false;
    }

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
    setAdsReady(true);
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
  const [ready, setReady] = useState(adsReady);
  useEffect(() => {
    let live = true;
    const sync = (value: boolean) => {
      if (live) setReady(value);
    };
    listeners.add(sync);
    prepareMobileAds().then((ok) => {
      if (live) setReady(ok);
    });
    return () => {
      live = false;
      listeners.delete(sync);
    };
  }, []);
  return ready;
}

export async function adsPrivacyOptionsRequired(): Promise<boolean> {
  await prepareMobileAds().catch(() => false);
  try {
    const info = await AdsConsent.getConsentInfo();
    return info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    return false;
  }
}

export async function showAdsPrivacyOptions(): Promise<void> {
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch {
    return;
  }
  try {
    const { canRequestAds } = await AdsConsent.getConsentInfo();
    if (!canRequestAds) {
      sdkStart = null;
      setAdsReady(false);
      return;
    }
    if (!adsReady) {
      sdkStart = null;
      await startSdk().catch(() => false);
    }
  } catch {
    // Keep the previous ads state if consent info cannot be read.
  }
}
