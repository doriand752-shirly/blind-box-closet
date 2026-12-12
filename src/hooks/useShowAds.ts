import { useAuth } from "../context/AuthContext";
import { useAdFree } from "../services/adFree";
import { useAdsReady } from "../services/mobileAds";

export function useShowAds(): boolean {
  const ready = useAdsReady();
  const { user, loading } = useAuth();
  const adFree = useAdFree();
  if (loading || !adFree.known || !ready) return false;
  if (user?.is_power_user) return false;
  if (adFree.until) return false;
  return true;
}
