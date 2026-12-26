import { Platform } from "react-native";

const IOS_AD_UNITS = {
  news: "ca-app-pub-5892183761290562/2798310181",
  tabBanner: "ca-app-pub-5892183761290562/1904332232",
  rewardedWeek: "ca-app-pub-5892183761290562/9126759864",
} as const;

const ANDROID_AD_UNITS = {
  news: "ca-app-pub-5892183761290562/2739234890",
  tabBanner: "ca-app-pub-5892183761290562/9356614138",
  rewardedWeek: "ca-app-pub-5892183761290562/9436505182",
} as const;

export const AD_UNITS = Platform.OS === "android" ? ANDROID_AD_UNITS : IOS_AD_UNITS;
