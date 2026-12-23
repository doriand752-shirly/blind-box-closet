import React, { useEffect, useState } from "react";
import { ActivityIndicator, Keyboard, StyleSheet, View } from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import {
  BottomTabBar,
  createBottomTabNavigator,
  type BottomTabBarProps,
} from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { AppIcon, type AppIconName } from "../components/icons/AppIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useCommunityTab } from "../context/CommunityTabContext";
import { useLocale } from "../i18n/LocaleContext";
import { isOnboardingDone } from "../services/brandPrefs";
import { colors, fonts } from "../theme";
import { LanguageScreen } from "../screens/LanguageScreen";
import { AuthScreen } from "../screens/AuthScreen";
import { OnboardingScreen } from "../screens/OnboardingScreen";
import { CollectionsScreen } from "../screens/CollectionsScreen";
import { BrandCollectionScreen } from "../screens/BrandCollectionScreen";
import { WishlistScreen } from "../screens/WishlistScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { ManageCollectionsScreen } from "../screens/ManageCollectionsScreen";
import { FriendsScreen } from "../screens/FriendsScreen";
import { FriendCollectionScreen } from "../screens/FriendCollectionScreen";
import { NewsScreen } from "../screens/NewsScreen";
import { AdminScreen } from "../screens/AdminScreen";
import { BugReportScreen } from "../screens/BugReportScreen";
import { TabBanner } from "../components/TabBanner";
import { useLayout } from "../hooks/useLayout";
import { useShowAds } from "../hooks/useShowAds";
import { useTabBannerUnlocked } from "../services/tabBannerGate";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.bg,
    card: colors.bgElevated,
    text: colors.text,
    border: colors.border,
    primary: colors.progressActive,
  },
};

function CollectionsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen
        name="CollectionsHome"
        component={CollectionsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="BrandCollection"
        component={BrandCollectionScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Wishlist"
        component={WishlistScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ManageCollections"
        component={ManageCollectionsScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

function SettingsStack() {
  const { user, isGuest } = useAuth();
  const showAdmin = Boolean(user?.is_admin) && !isGuest;

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.bold },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen
        name="SettingsHome"
        component={SettingsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Language"
        component={LanguageScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ManageCollections"
        component={ManageCollectionsScreen}
        options={{ headerShown: false }}
      />
      {showAdmin ? (
        <Stack.Screen name="Admin" component={AdminScreen} options={{ headerShown: false }} />
      ) : null}
      <Stack.Screen
        name="BugReport"
        component={BugReportScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

function FriendsStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen
        name="FriendsHome"
        component={FriendsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="FriendCollection"
        component={FriendCollectionScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

function TabsWithBanner({
  closed,
  onClose,
  ...props
}: BottomTabBarProps & { closed: boolean; onClose: () => void }) {
  const showAds = useShowAds();
  const unlocked = useTabBannerUnlocked();
  const { showCommunityTab } = useCommunityTab();
  const { width, height, split } = useLayout();
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(false);
  const visible = showAds && unlocked && !closed && !keyboard;
  const currentTab = props.state.routes[props.state.index]?.name;
  const bannerKey = `${Math.round(width)}x${Math.round(height)}`;

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboard(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    if (!showCommunityTab && currentTab === "NewsTab") {
      props.navigation.navigate("CollectionsTab");
    }
  }, [showCommunityTab, currentTab, props.navigation]);

  return (
    <View
      style={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
        backgroundColor: colors.bg,
      }}
    >
      {visible ? (
        <View style={split ? styles.splitBanner : undefined}>
          <TabBanner key={bannerKey} onClose={onClose} />
        </View>
      ) : null}
      <BottomTabBar {...props} />
    </View>
  );
}

function MainTabs() {
  const insets = useSafeAreaInsets();
  const { t } = useLocale();
  const { showCommunityTab } = useCommunityTab();
  const tabHeight = 56 + insets.bottom;
  const [bannerClosed, setBannerClosed] = useState(false);

  return (
    <Tab.Navigator
      tabBar={(props) => (
        <TabsWithBanner
          {...props}
          closed={bannerClosed}
          onClose={() => setBannerClosed(true)}
        />
      )}
      screenOptions={({ route }) => ({
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.borderStrong,
          height: tabHeight,
          paddingTop: 6,
          paddingBottom: insets.bottom,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.semibold,
          fontSize: 11,
        },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textDim,
        tabBarIcon: ({ color, focused }) => {
          const map: Record<string, AppIconName> = {
            CollectionsTab: "home",
            NewsTab: "news",
            FriendsTab: "friends",
            SettingsTab: "settings",
          };
          return (
            <AppIcon name={map[route.name] || "home"} size={25} color={color} filled={focused} />
          );
        },
      })}
    >
      <Tab.Screen
        name="CollectionsTab"
        component={CollectionsStack}
        options={{ title: t("home") }}
      />
      <Tab.Screen
        name="NewsTab"
        component={NewsScreen}
        options={{
          title: t("newsTab"),
          tabBarButton: showCommunityTab ? undefined : () => null,
          tabBarItemStyle: showCommunityTab ? undefined : { display: "none" },
        }}
      />
      <Tab.Screen
        name="FriendsTab"
        component={FriendsStack}
        options={{ title: t("friends") }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsStack}
        options={{ title: t("settings") }}
      />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { user, loading } = useAuth();
  const { locale, ready } = useLocale();
  const { ready: communityTabReady } = useCommunityTab();
  // The onboarding answer belongs to one account. Until it is known for the
  // current one, show the boot screen rather than flashing the home screen.
  const userId = user?.id ?? "";
  const [onboarding, setOnboarding] = useState<{ userId: string; needed: boolean } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void isOnboardingDone().then((done) => {
      if (alive) setOnboarding({ userId, needed: !done });
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  const onboardingChecked = onboarding?.userId === userId;
  const needsOnboarding = onboarding?.userId === userId && onboarding.needed;

  if (!ready || loading || (user && !onboardingChecked) || (user && !communityTabReady)) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={colors.progressActive} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <RootStack.Navigator screenOptions={{ headerShown: false, animation: "fade" }}>
        {!locale ? (
          <RootStack.Screen name="Language" component={LanguageScreen} />
        ) : !user ? (
          <RootStack.Screen name="Auth" component={AuthScreen} />
        ) : needsOnboarding ? (
          <RootStack.Screen name="Onboarding">
            {() => (
              <OnboardingScreen onDone={() => setOnboarding({ userId, needed: false })} />
            )}
          </RootStack.Screen>
        ) : (
          <RootStack.Screen name="Main" component={MainTabs} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  splitBanner: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 720,
  },
});
