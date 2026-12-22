import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY_PREFIX = "bbc_show_community_tab:";
const HIDDEN_BY_DEFAULT_USERNAMES = new Set(["emmasmiski"]);

export function defaultShowCommunityTab(username?: string | null): boolean {
  return !HIDDEN_BY_DEFAULT_USERNAMES.has((username || "").trim().toLowerCase());
}

export async function loadShowCommunityTab(
  userId: string,
  username?: string | null,
): Promise<boolean> {
  const raw = await AsyncStorage.getItem(KEY_PREFIX + userId);
  if (raw === "1") return true;
  if (raw === "0") return false;
  return defaultShowCommunityTab(username);
}

export async function saveShowCommunityTab(userId: string, show: boolean): Promise<void> {
  await AsyncStorage.setItem(KEY_PREFIX + userId, show ? "1" : "0");
}
