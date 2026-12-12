import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

const KEY = "bbc_install_id";

export async function getOrCreateInstallId() {
  try {
    const SecureStore = await import("expo-secure-store");
    const existing = await SecureStore.getItemAsync(KEY);
    if (existing) return existing;
    const id = Crypto.randomUUID();
    await SecureStore.setItemAsync(KEY, id);
    await AsyncStorage.setItem(KEY, id);
    return id;
  } catch {
    const existing = await AsyncStorage.getItem(KEY);
    if (existing) return existing;
    const id = Crypto.randomUUID();
    await AsyncStorage.setItem(KEY, id);
    return id;
  }
}
