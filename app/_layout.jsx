import * as SplashScreen from 'expo-splash-screen';
import { Stack, usePathname } from 'expo-router';
import { View, Platform, AppState } from 'react-native';
import { StatusBar } from 'react-native';
import { useEffect, useRef } from 'react';
import mobileAds, { AppOpenAd, AdEventType } from 'react-native-google-mobile-ads';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { getApp } from '@react-native-firebase/app';
import { getAnalytics, setAnalyticsCollectionEnabled, logEvent } from '@react-native-firebase/analytics';
import * as Speech from 'expo-speech';
import Header from './components/Header';
import BottomBar from './components/BottomBar';
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext';
import { signalAppOpenDone } from '../src/adState';
import { trackEvent } from '../src/analytics';
import { migrateOldData } from '../src/spacedRepetition';

const LEVELS = ["A1", "A2", "A3", "A4"];

SplashScreen.preventAutoHideAsync();

function ThemedLayout() {
  const pathname = usePathname();
  const { theme } = useTheme();
  const hideHeaderOnPages = ['/'];
  const hideBar = hideHeaderOnPages.includes(pathname) || pathname === '/quiz' || pathname === '/match_quiz' || pathname === '/all_words' || pathname === '/vocabulary_details' || pathname === '/change_level' || pathname === '/lesson_quiz' || pathname === '/lesson' || pathname === '/review' || pathname === '/category_detail';

  return (
    <View style={{ flex: 1 }}>
      <StatusBar
        barStyle={theme.textPrimary === "#ffffff" ? "light-content" : "dark-content"}
        backgroundColor={theme.background}
        translucent={Platform.OS === 'android' ? false : true}
      />
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <Stack screenOptions={{ animation: "fade" }}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="plan" options={{ headerShown: false }} />
          <Stack.Screen name="home" options={{ headerShown: false }} />
          <Stack.Screen name="vocabulary_details" options={{ headerShown: false }} />
          <Stack.Screen name="quiz" options={{ headerShown: false }} />
          <Stack.Screen name="stats" options={{ headerShown: false }} />
          <Stack.Screen name="category_detail" options={{ headerShown: false }} />
          <Stack.Screen name="match_quiz" options={{ headerShown: false }} />
          <Stack.Screen name="quizzes" options={{ headerShown: false }} />
          <Stack.Screen name="change_level" options={{ headerShown: false }} />
          <Stack.Screen name="all_words" options={{ headerShown: false }} />
          <Stack.Screen name="review" options={{ headerShown: false }} />
          <Stack.Screen name="lesson" options={{ headerShown: false }} />
          <Stack.Screen name="lesson_quiz" options={{ headerShown: false }} />
        </Stack>
      </View>
      {!hideBar && <BottomBar />}
    </View>
  );
}

export default function RootLayout() {
  const adRef = useRef(null);

  useEffect(() => {
    const firebaseApp = getApp();
    const fbAnalytics = getAnalytics(firebaseApp);
    setAnalyticsCollectionEnabled(fbAnalytics, true);
    logEvent(fbAnalytics, "app_open", { source: "cold_start" });

    let blockShow = false;
    let splashHidden = false;

    const hideSplash = () => {
      if (splashHidden) return;
      splashHidden = true;
      SplashScreen.hideAsync();
      signalAppOpenDone();
    };

    const tryShow = async () => {
      const ad = adRef.current;
      if (!ad?.loaded) return;
      ad.show();
      trackEvent("ad_impression", { type: "app_open" });
    };

    (async () => {
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        hideSplash();
        return;
      }

      mobileAds().initialize();
      Speech.speak(" ", { language: "en", volume: 0.01 });

      const ad = AppOpenAd.createForAdRequest("ca-app-pub-2457056647075551/8312266135");
      adRef.current = ad;

      ad.addAdEventListener(AdEventType.LOADED, () => {
        if (blockShow) return;
        blockShow = true;
        tryShow();
      });

      ad.addAdEventListener(AdEventType.CLOSED, () => {
        blockShow = true;
        hideSplash();
        setTimeout(() => ad.load(), 500);
      });

      ad.addAdEventListener(AdEventType.ERROR, () => {
        setTimeout(() => ad.load(), 5000);
      });

      ad.load();
    })();

    (async () => {
      for (const lvl of LEVELS) {
        try { await migrateOldData(lvl); } catch {}
      }
    })();

    setTimeout(hideSplash, 10000);

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState.match(/inactive|background/)) {
        Speech.stop();
      }
    });

    return () => subscription.remove();
  }, []);

  return (
    <ThemeProvider>
      <ThemedLayout />
    </ThemeProvider>
  );
}
