import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  NotoSans_400Regular,
  NotoSans_500Medium,
  NotoSans_600SemiBold,
  NotoSans_700Bold,
  NotoSans_800ExtraBold,
} from "@expo-google-fonts/noto-sans";
import {
  NotoSerif_600SemiBold,
  NotoSerif_700Bold,
} from "@expo-google-fonts/noto-serif";
import { AuthProvider } from "./src/context/AuthContext";
import { CommunityTabProvider } from "./src/context/CommunityTabContext";
import { prepareMobileAds } from "./src/services/mobileAds";
import { hydrateAdFree } from "./src/services/adFree";
import { StoreReviewPrompt } from "./src/services/storeReview";
import { LocaleProvider } from "./src/i18n/LocaleContext";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { colors } from "./src/theme";

export default function App() {
  useEffect(() => {
    void prepareMobileAds();
    void hydrateAdFree();
  }, []);

  const [fontsLoaded] = useFonts({
    NotoSans_400Regular,
    NotoSans_500Medium,
    NotoSans_600SemiBold,
    NotoSans_700Bold,
    NotoSans_800ExtraBold,
    NotoSerif_600SemiBold,
    NotoSerif_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator color={colors.mintDeep} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LocaleProvider>
          <StoreReviewPrompt />
          <AuthProvider>
            <CommunityTabProvider>
              <StatusBar style="dark" />
              <RootNavigator />
            </CommunityTabProvider>
          </AuthProvider>
        </LocaleProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
