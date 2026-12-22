import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import {
  defaultShowCommunityTab,
  loadShowCommunityTab,
  saveShowCommunityTab,
} from "../services/communityTabPrefs";

type CommunityTabContextValue = {
  showCommunityTab: boolean;
  ready: boolean;
  setShowCommunityTab: (show: boolean) => Promise<void>;
};

const CommunityTabContext = createContext<CommunityTabContextValue | null>(null);

export function CommunityTabProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const username = user?.username ?? null;
  const [prefs, setPrefs] = useState<{ userId: string; show: boolean } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void loadShowCommunityTab(userId, username)
      .then((show) => {
        if (alive) setPrefs({ userId, show });
      })
      .catch(() => {
        if (alive) setPrefs({ userId, show: defaultShowCommunityTab(username) });
      });
    return () => {
      alive = false;
    };
  }, [userId, username]);

  const ready = !userId || prefs?.userId === userId;
  const showCommunityTab =
    prefs?.userId === userId ? prefs.show : defaultShowCommunityTab(username);

  const setShowCommunityTab = useCallback(
    async (show: boolean) => {
      if (!userId) return;
      setPrefs({ userId, show });
      await saveShowCommunityTab(userId, show);
    },
    [userId],
  );

  const value = useMemo(
    () => ({ showCommunityTab, ready, setShowCommunityTab }),
    [showCommunityTab, ready, setShowCommunityTab],
  );

  return (
    <CommunityTabContext.Provider value={value}>{children}</CommunityTabContext.Provider>
  );
}

export function useCommunityTab() {
  const ctx = useContext(CommunityTabContext);
  if (!ctx) throw new Error("useCommunityTab must be used within CommunityTabProvider");
  return ctx;
}
