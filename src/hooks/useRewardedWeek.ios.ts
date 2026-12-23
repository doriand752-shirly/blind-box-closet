import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import { TestIds, useRewardedAd } from "react-native-google-mobile-ads";
import { useShowAds } from "./useShowAds";
import { useLocale } from "../i18n/LocaleContext";
import { grantAdFreeWeek } from "../services/adFree";
import { AD_UNITS } from "../services/adUnits";

const UNIT_ID = __DEV__ ? TestIds.REWARDED : AD_UNITS.rewardedWeek;

export function useRewardedWeek() {
  const { t } = useLocale();
  const showAds = useShowAds();
  const { status, show, load, earnedReward } = useRewardedAd({
    adUnitId: showAds ? UNIT_ID : null,
    autoLoad: showAds,
  });
  const granted = useRef(false);
  const waiting = useRef(false);

  useEffect(() => {
    if (!earnedReward) {
      granted.current = false;
      return;
    }
    if (granted.current) return;
    granted.current = true;
    waiting.current = false;
    void grantAdFreeWeek().then(() => {
      Alert.alert(t("ok"), t("adFreeGranted"));
    });
  }, [earnedReward, t]);

  useEffect(() => {
    if (!waiting.current || status !== "loaded") return;
    waiting.current = false;
    show();
  }, [show, status]);

  useEffect(() => {
    if (!waiting.current) return;
    if (status !== "error" && status !== "no-fill") return;
    waiting.current = false;
    Alert.alert(t("error"), t("adFreeUnavailable"));
  }, [status, t]);

  const busy = status === "loading" || status === "showing";
  const start = () => {
    if (!showAds || busy) return;
    if (status === "loaded") {
      show();
      return;
    }
    waiting.current = true;
    load();
  };

  return { available: showAds, busy, start };
}
