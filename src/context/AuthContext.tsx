import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { User } from "../types/models";
import { api } from "../services/api";
import {
  ensureCollectionSynced,
  markCollectionDirty,
} from "../services/collectionSync";
import { getOrCreateInstallId } from "../services/installId";

const GUEST_KEY = "bbc_guest";
const TOKEN_KEY = "bbc_token";

const LOCAL_USER: User = {
  id: "local",
  apple_sub: "local",
  email: null,
  display_name: "Collector",
  username: null,
  is_admin: false,
  is_power_user: false,
};

type AuthContextValue = {
  user: User | null;
  token: string | null;
  isGuest: boolean;
  loading: boolean;
  startLocal: () => Promise<void>;
  register: (input: {
    email: string;
    password: string;
    username: string;
  }) => Promise<void>;
  login: (input: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateActivityVisibility: (visibility: "everyone" | "friends") => Promise<void>;
  clearLocalData: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function persistToken(token: string | null) {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    try {
      const SecureStore = await import("expo-secure-store");
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } catch {
      // SecureStore may be unavailable.
    }
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
    try {
      const SecureStore = await import("expo-secure-store");
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    } catch {
      // ignore
    }
  }
}

async function readToken() {
  try {
    const SecureStore = await import("expo-secure-store");
    const secure = await SecureStore.getItemAsync(TOKEN_KEY);
    if (secure) return secure;
  } catch {
    // ignore
  }
  return AsyncStorage.getItem(TOKEN_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback(async (nextToken: string, nextUser: User) => {
    await AsyncStorage.removeItem(GUEST_KEY);
    await persistToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    try {
      await ensureCollectionSynced(nextToken, true);
    } catch {
      // Sync best-effort; the checklist stays on the device and retries later.
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const saved = await readToken();
        if (saved) {
          try {
            const me = await api.me(saved);
            setToken(saved);
            setUser(me.user);
            await AsyncStorage.removeItem(GUEST_KEY);
            return;
          } catch {
            await persistToken(null);
          }
        }
        const guest = await AsyncStorage.getItem(GUEST_KEY);
        if (guest === "1") setUser(LOCAL_USER);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const installId = await getOrCreateInstallId();
        if (!alive) return;
        await api.reportInstall(installId, token);
      } catch {
        // Install ping is best-effort and must not block the app.
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void ensureCollectionSynced(token);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void ensureCollectionSynced(token);
    });
    return () => sub.remove();
  }, [token]);

  const startLocal = useCallback(async () => {
    await persistToken(null);
    await AsyncStorage.setItem(GUEST_KEY, "1");
    setToken(null);
    setUser(LOCAL_USER);
  }, []);

  const register = useCallback(
    async (input: { email: string; password: string; username: string }) => {
      const installId = await getOrCreateInstallId();
      const res = await api.register({ ...input, installId });
      await applySession(res.token, res.user);
    },
    [applySession],
  );

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      const installId = await getOrCreateInstallId();
      const res = await api.login({ ...input, installId });
      await applySession(res.token, res.user);
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    markCollectionDirty();
    await persistToken(null);
    await AsyncStorage.removeItem(GUEST_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!token) throw new Error("no-account");
    await api.deleteAccount(token);
    markCollectionDirty();
    await AsyncStorage.removeItem("bbc_local_collection");
    await persistToken(null);
    await AsyncStorage.removeItem(GUEST_KEY);
    setToken(null);
    setUser(null);
  }, [token]);

  const updateActivityVisibility = useCallback(
    async (visibility: "everyone" | "friends") => {
      if (!token) return;
      const res = await api.updateProfile(token, { activity_visibility: visibility });
      setUser(res.user);
    },
    [token],
  );

  const clearLocalData = useCallback(async () => {
    await AsyncStorage.removeItem("bbc_local_collection");
    if (token) {
      // Keep account; wipe only local cache. Server remains source of truth.
      setUser((u) => u);
      return;
    }
    try {
      const installId = await getOrCreateInstallId();
      await api.clearGuestLikes(installId);
    } catch {
      // Local wipe still proceeds if the like cleanup cannot reach the server.
    }
    await AsyncStorage.setItem(GUEST_KEY, "1");
    setUser(LOCAL_USER);
  }, [token]);

  const refreshMe = useCallback(async () => {
    if (!token) return;
    const me = await api.me(token);
    setUser(me.user);
  }, [token]);

  const value = useMemo(
    () => ({
      user,
      token,
      isGuest: Boolean(user) && !token,
      loading,
      startLocal,
      register,
      login,
      signOut,
      deleteAccount,
      updateActivityVisibility,
      clearLocalData,
      refreshMe,
    }),
    [
      user,
      token,
      loading,
      startLocal,
      register,
      login,
      signOut,
      deleteAccount,
      updateActivityVisibility,
      clearLocalData,
      refreshMe,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
