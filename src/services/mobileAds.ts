export function prepareMobileAds(): Promise<boolean> {
  return Promise.resolve(false);
}

export function useAdsReady(): boolean {
  return false;
}

export async function adsPrivacyOptionsRequired(): Promise<boolean> {
  return false;
}

export async function showAdsPrivacyOptions(): Promise<void> {
  return undefined;
}
