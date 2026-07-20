import * as SplashScreen from 'expo-splash-screen';
import { Stack as ExpoStack, usePathname } from 'expo-router';
import { View, Platform, AppState } from 'react-native';
import { StatusBar } from 'react-native';
import { useEffect, useRef, memo } from 'react';
import mobileAds, { AppOpenAd, AdEventType } from 'react-native-google-mobile-ads';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { getApp } from '@react-native-firebase/app';
import { getAnalytics, setAnalyticsCollectionEnabled, logEvent } from '@react-native-firebase/analytics';
import * as Speech from 'expo-speech';
import BottomBar from './components/BottomBar';
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext';
import { signalAppOpenDone } from '../src/adState';
import { trackEvent } from '../src/analytics';
import { migrateOldData } from '../src/spacedRepetition';

const Stack = memo(ExpoStack);

const LEVELS = ["A1", "A2", "A3", "A4"];
const _screenOptions = { 
  animation: "fade", 
  headerShown: false  
};

SplashScreen.preventAutoHideAsync();

function BottomBarWrapper() {
  const pathname = usePathname();
  const hideBar = ['/', '/quiz', '/match_quiz', '/all_words', '/vocabulary_details', '/change_level', '/lesson_quiz', '/lesson', '/review', '/category_detail'].includes(pathname);
  if (hideBar) return null;
  return <BottomBar />;
}

function ThemedLayout() {



  const { theme } = useTheme();

  return (
    <View style={{ flex: 1 }}>
      <StatusBar
        barStyle={theme.textPrimary === "#ffffff" ? "light-content" : "dark-content"}
        backgroundColor={theme.background}
        translucent={Platform.OS === 'android' ? false : true}
      />
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <Stack screenOptions={_screenOptions} />
      </View>
      <BottomBarWrapper />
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
      signalAppOpenDone();
      SplashScreen.hideAsync();
    };

    const tryShow = async () => {
      const ad = adRef.current;
      if (!ad?.loaded) return;
      ad.show();
      trackEvent("ad_impression", { type: "app_open" });
    };

    (async () => {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      const key = `progress_${today}`;
      const existing = await AsyncStorage.getItem(key);
      const data = existing ? { ...JSON.parse(existing), opened: true } : { opened: true };
      await AsyncStorage.setItem(key, JSON.stringify(data));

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

    setTimeout(() => { blockShow = true; hideSplash(); }, 5000);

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
