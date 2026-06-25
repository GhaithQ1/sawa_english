import { getApp } from "@react-native-firebase/app";
import { getAnalytics, logEvent } from "@react-native-firebase/analytics";

const analytics = getAnalytics(getApp());

export const trackEvent = async (name, params) => {
  try {
    await logEvent(analytics, name, params);
  } catch (e) {}
};

export const trackScreen = async (screenName) => {
  try {
    await logEvent(analytics, "screen_view", {
      screen_name: screenName,
      screen_class: screenName,
    });
  } catch (e) {}
};
