import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "bbc_like_hint_seen";

export async function hasSeenLikeHint() {
  return (await AsyncStorage.getItem(KEY)) === "1";
}

export async function markLikeHintSeen() {
  await AsyncStorage.setItem(KEY, "1");
}
