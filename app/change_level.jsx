import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLevelConfig } from "../data/levelData";
import { useState, useEffect, useRef, useMemo, memo } from "react";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackEvent, trackScreen } from "../src/analytics";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";

function ChangeLevelScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useScreenTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [currentLevel, setCurrentLevel] = useState("A1");
  const [toastVisible, setToastVisible] = useState(false);
  const [showInfo, setShowInfo] = useState(true);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimeout = useRef(null);

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem("@selected_level");
      setCurrentLevel(saved || "A1");
      const hidden = await AsyncStorage.getItem("@hide_level_info");
      if (hidden === "true") setShowInfo(false);
    })();
    trackScreen("change_level");
  }, []);

  const showToast = () => {
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    toastAnim.setValue(0);
    setToastVisible(true);
    Animated.timing(toastAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
    toastTimeout.current = setTimeout(() => {
      Animated.timing(toastAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(() => setToastVisible(false));
    }, 2000);
  };

  const levels = [
    {
      key: "A1",
      color: "#4caf50",
      title: "مبتدئ",
      desc: "المفردات الأساسية والكلمات اليومية",
    },
    {
      key: "A2",
      color: "#f3c000",
      title: "أساسي",
      desc: "جمل بسيطة ومفردات متنوعة",
    },
    {
      key: "A3",
      color: "#ff6b35",
      title: "متوسط",
      desc: "تعبيرات أكثر تعقيداً ومحادثات",
    },
    {
      key: "A4",
      color: "#9c27b0",
      title: "متقدم",
      desc: "مفردات متقدمة ومواقف متنوعة",
    },
  ];

  const handleSelectLevel = async (lv) => {
    const cfg = getLevelConfig(lv);
    if (cfg.disabled) {
      showToast();
      return;
    }
    await AsyncStorage.setItem("@selected_level", lv);
    trackEvent("level_changed", { level: lv });
    router.replace('/home');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>تغيير المستوى</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {showInfo && (
          <View style={styles.infoCard}>
            <TouchableOpacity
              style={styles.closeInfoBtn}
              onPress={async () => {
                setShowInfo(false);
                await AsyncStorage.setItem("@hide_level_info", "true");
              }}
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
            <Text style={styles.infoTitle}>تغيير المستوى</Text>
            <Text style={styles.infoText}>
              عندما تُغيِّر المستوى، سيتم عرض مفردات ومحتوى المستوى الجديد الذي
              اخترته.
            </Text>
            <View style={styles.infoBullets}>
              <Text style={styles.infoText}>
                ما يميز النظام هو أن تقدّمك في كل مستوى يُحفظ بشكل منفصل، ويشمل
                ذلك:
              </Text>
              <View style={styles.bulletItem}>
                <Text style={styles.bulletText}>الكلمات التي تعلمتها.</Text>
                <Text style={styles.bulletDot}>•</Text>
              </View>
              <View style={styles.bulletItem}>
                <Text style={styles.bulletText}>سجلّك في الاختبارات.</Text>
                <Text style={styles.bulletDot}>•</Text>
              </View>
              <Text style={styles.infoText}>
                بفضل هذه الميزة، يمكنك التنقل بين المستويات بحرية تامة دون أن
                تفقد أي جزء من تقدّمك في أي مستوى.
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.sectionLabel}>اختر المستوى</Text>

        {levels.map((lv) => {
          const cfg = getLevelConfig(lv.key);
          const isActive = lv.key === currentLevel;
          const isDisabled = cfg.disabled;

          return (
            <TouchableOpacity
              key={lv.key}
              style={[
                styles.levelCard,
                isActive && { borderColor: lv.color, borderWidth: 2 },
                !isActive && { borderColor: colors.card },
                isDisabled && styles.levelCardDisabled,
              ]}
              onPress={() => handleSelectLevel(lv.key)}
              activeOpacity={isDisabled ? 1 : 0.7}
            >
              <View style={[styles.levelBadge, { backgroundColor: lv.color }]}>
                <Text style={styles.levelBadgeText}>{lv.key}</Text>
              </View>

              <View style={styles.levelInfo}>
                <Text style={styles.levelTitle}>{lv.title}</Text>
                <Text style={styles.levelDesc}>{lv.desc}</Text>
              </View>

              {isActive && (
                <View
                  style={[styles.activeBadge, { backgroundColor: lv.color }]}
                >
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={colors.textOnAccent}
                  />
                  <Text style={styles.activeBadgeText}>مفعل</Text>
                </View>
              )}

              {isDisabled && (
                <Ionicons name="lock-closed" size={20} color={colors.border} />
              )}

              {!isActive && !isDisabled && (
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={colors.textMuted}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {toastVisible && (
        <Animated.View
          style={[
            styles.toast,
            {
              bottom: 10,
              opacity: toastAnim,
              transform: [
                {
                  translateX: toastAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [120, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={styles.toastText}>قريباً </Text>
        </Animated.View>
      )}
      <View style={[styles.bannerContainer, { paddingBottom: insets.bottom }]}>
        <BannerAd
          unitId="ca-app-pub-2457056647075551/5727883678"
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        />
      </View>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.card,
    },
    headerSpacer: { width: 32 },
    backBtn: { padding: 4 },
    headerTitle: {
      fontSize: 18,
      fontWeight: "bold",
      color: colors.accent,
      textAlign: "center",
    },
    scrollContent: { paddingHorizontal: 10, paddingVertical: 20, paddingBottom: 160 },
    infoCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 15,
      alignItems: "center",
      marginBottom: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 0.5,
    },
    infoIconWrap: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: "rgba(243,192,0,0.12)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 12,
    },
    closeInfoBtn: {
      position: "absolute",
      top: 8,
      left: 8,
      width: 28,
      height: 28,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      zIndex: 1,
    },
    infoTitle: {
      fontSize: 18,
      fontWeight: "bold",
      color: colors.accent,
      marginBottom: 5,
    },
    infoText: {
      fontSize: 13,
      color: colors.textTertiary,
      lineHeight: 22,
      textAlign: "right",
    },
    infoBullets: { marginTop: 8, alignSelf: "stretch" },
    bulletItem: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 6,
      marginTop: 3,
    },
    bulletDot: { fontSize: 13, color: colors.accent, lineHeight: 22 },
    bulletText: {
      flex: 1,
      fontSize: 13,
      color: colors.textTertiary,
      lineHeight: 22,
      textAlign: "right",
    },
    sectionLabel: {
      fontSize: 15,
      fontWeight: "bold",
      color: colors.textSecondary,
      marginBottom: 12,
      textAlign: "right",
    },
    levelCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 1,
    },
    levelCardDisabled: { opacity: 0.45 },
    levelBadge: {
      width: 52,
      height: 52,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
    },
    levelBadgeText: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.textOnAccent,
    },
    levelInfo: { flex: 1, marginLeft: 14 },
    levelTitle: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.textPrimary,
      marginBottom: 3,
      
    },
    levelDesc: { fontSize: 12, color: colors.textSecondary },
    activeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    activeBadgeText: {
      fontSize: 11,
      fontWeight: "bold",
      color: colors.textOnAccent,
    },
    toast: {
      position: "absolute",
      right: 20,
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 14,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
    },
    toastText: { fontSize: 13, fontWeight: "bold", color: colors.textOnAccent },
    bannerContainer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: "center",
      backgroundColor: colors.background,
    },
  });

export default memo(ChangeLevelScreen);
