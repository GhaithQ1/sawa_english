import { useState, useEffect, useRef, useMemo, useCallback, memo } from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getIcon } from "../src/theme/iconMap";
import { useToggleTheme } from "../src/theme/ThemeContext";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackScreen } from "../src/analytics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLevelConfig, getCategoryData } from "../data/levelData";
import { getCatSRCounts, getDueCount, getNewWordCount } from "../src/spacedRepetition";

function PhrasesScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useScreenTheme();
  const toggleTheme = useToggleTheme();
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [level, setLevel] = useState("A1");
  const [config, setConfig] = useState(null);
  const [streakCount, setStreakCount] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [newWordCount, setNewWordCount] = useState(0);
  const mounted = useRef(true);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const getCurrentLevel = async () => {
    const saved = await AsyncStorage.getItem("@selected_level");
    return saved || "A1";
  };

  const loadAllStats = async (silent = false) => {
    try {
      if (!mounted.current) return;
      if (!silent) setLoading(true);
      const currentLevel = await getCurrentLevel();
      if (!mounted.current) return;
      setLevel(currentLevel);
      const cfg = getLevelConfig(currentLevel);
      setConfig(cfg);

      const statsData = {};
      for (const cat of cfg.categories) {
        const catData = getCategoryData(currentLevel, cat.key);
        const total = catData.length;
        const catSr = await getCatSRCounts(currentLevel, cat.key);

        statsData[cat.key] = {
          learned: catSr.learning + catSr.hard,
          memorized: catSr.known + catSr.mastered,
          total,
          learnedPercent: total > 0 ? ((catSr.learning + catSr.hard) / total) * 100 : 0,
          memorizedPercent: total > 0 ? ((catSr.known + catSr.mastered) / total) * 100 : 0,
        };
      }
      if (!mounted.current) return;
      setStats(statsData);

      const srCount = await getNewWordCount(currentLevel);
      const due = await getDueCount(currentLevel);
      if (!mounted.current) return;
      setNewWordCount(srCount);
      setReviewCount(due);
      if (!mounted.current) return;
      if (!silent) setLoading(false);
    } catch (error) {
      console.error("خطأ في تحميل الإحصائيات:", error);
      if (!mounted.current) return;
      if (!silent) setLoading(false);
    }
  };

  const calculateStreak = async () => {
    try {
      let streak = 0;
      const today = new Date();
      for (let i = 0; i < 365; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const key = `progress_${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        const data = await AsyncStorage.getItem(key);
        if (data) {
          const p = JSON.parse(data);
          if (p.opened) streak++;
          else break;
        } else break;
      }
      setStreakCount(streak);
    } catch {}
  };

  useEffect(() => {
    mounted.current = true;
    loadAllStats();
    calculateStreak();
    return () => {
      mounted.current = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      trackScreen("home");
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      loadAllStats(true);
    }, []),
  );

  const handleCategoryPress = (category, index) => {
    router.push({
      pathname: "vocabulary_details",
      params: { type: category.key, title: category.ar, level },
    });
  };

  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top,
        backgroundColor: colors.background,
      }}
    >
      <View style={styles.headerContainer}>
        <View style={styles.headerLeft}>
          <TouchableOpacity style={styles.headerStreakBtn} activeOpacity={0.6}>
            <Ionicons name="flame" size={20} color={colors.flame} />
            <Text style={styles.streakText}>{streakCount}</Text>
            
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerNotifBtn}
            onPress={() => router.push("/review")}
            activeOpacity={0.6}
          >
            <Ionicons name="notifications-outline" size={20} color={colors.accent} />
            {reviewCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{reviewCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.pageTitle}>
          {config ? `مستوى ${config.name}` : "تصنيفات اللغة الإنجليزية"}
        </Text>
        <TouchableOpacity
          onPress={toggleTheme}
          style={styles.headerThemeBtn}
          activeOpacity={0.6}
        >
          <Ionicons
            name={isDark ? "sunny-outline" : "moon-outline"}
            size={22}
            color={colors.accent}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {config && (
          <>

          <View style={styles.cardsContainer}>
            {config.categories.map((category, index) => {
              const categoryStats = stats[category.key] || {
                learned: 0,
                memorized: 0,
                total: 0,
                learnedPercent: 0,
                memorizedPercent: 0,
              };
              const learnedPercent = Math.round(categoryStats.learnedPercent);
              const memorizedPercent = Math.round(
                categoryStats.memorizedPercent,
              );
              const LucideIcon = getIcon(category.icon);

              return (
                <View key={category.key} style={styles.cardWrapper}>
                  <TouchableOpacity
                    style={styles.card}
                    onPress={() => handleCategoryPress(category, index)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.cardContent}>
                      <View
                        style={[
                          styles.iconCircle,
                          { backgroundColor: colors.iconInactive + "18" },
                        ]}
                      >
                        {LucideIcon && (
                          <LucideIcon
                            size={26}
                            color={colors.iconInactive}
                            strokeWidth={1.5}
                          />
                        )}
                      </View>
                      <View style={styles.textContainer}>
                        <Text style={styles.englishText}>{category.en}</Text>
                        <Text style={styles.arabicText}>{category.ar}</Text>
                      </View>
                      {/* <Ionicons
                        name={isLocked ? "lock-closed" : "chevron-forward-outline"}
                        size={22}
                        color={isLocked ? "#F59E0B" : colors.textSecondary}
                        style={styles.arrowIcon}
                      /> */}
                    </View>
                    <View style={styles.progressMine}>
                      <View style={styles.progressSection}>
                        <View style={styles.progressHeader}>
                          <Text style={styles.progressValue}>
                            {learnedPercent}%
                          </Text>
                          <Text style={styles.progressLabel}>تعلمتها</Text>
                        </View>
                        <View style={styles.progressBarContainer}>
                          <View
                            style={[
                              styles.progressBar,
                              {
                                width: `${learnedPercent}%`,
                                backgroundColor: colors.success,
                              },
                            ]}
                          />
                        </View>
                      </View>
                      <View style={styles.progressSection}>
                        <View style={styles.progressHeader}>
                          <Text style={styles.progressValue}>
                            {memorizedPercent}%
                          </Text>
                          <Text style={styles.progressLabel}>اعرفها</Text>
                        </View>
                        <View style={styles.progressBarContainer}>
                          <View
                            style={[
                              styles.progressBar,
                              {
                                width: `${memorizedPercent}%`,
                                backgroundColor: colors.warning,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    </View>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {loading && (
        <View style={[StyleSheet.absoluteFill, styles.loadingOverlay]}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      )}
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingOverlay: {
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999,
  },
  contentContainer: { paddingHorizontal: 10, paddingBottom: 20 },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.accent,
    textAlign: "center",
  },
  headerThemeBtn: {
    position: "absolute",
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  headerLeft: {
    position: "absolute",
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerStreakBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 0,
  },
  headerNotifBtn: {
    position: "relative",
    width: 42,
    height: 42,
    borderRadius: 16,
    justifyContent: "center",
    // alignItems: "center",
  },
  notifBadge: {
    position: "absolute",
    top: 4,
    right: 15,
    minWidth: 16,
    height: 14,
    borderRadius: 50,
    backgroundColor: "#ef4444",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  notifBadgeText: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#fff",
  },
  streakText: {
    fontSize: 14,
    fontWeight: "bold",
    color: colors.flame,
  },
  cardsContainer: { flexDirection: "column", gap: 10, marginTop: 10 },
  cardWrapper: {
    position: "relative",
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 1,
  },
  card: {
    padding: 18,
    width: "100%",
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  textContainer: { flex: 1 },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  customIcon: { width: 30, height: 30 },
  arabicText: { fontSize: 14, color: colors.textTertiary, textAlign: "left" },
  englishText: {
    fontSize: 16,
    fontWeight: "bold",
    color: colors.textPrimary,
    textAlign: "left",
    marginBottom: 4,
  },
  arrowIcon: { marginLeft: 8 },
  progressSection: { marginTop: 8, flex: 1 },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  progressLabel: { fontSize: 11, color: colors.textTertiary, paddingLeft: 5 },
  progressValue: { fontSize: 11, color: colors.accent, fontWeight: "bold" },
  progressBarContainer: {
    height: 4,
    backgroundColor: colors.progressTrack,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBar: { height: "100%", borderRadius: 2 },
  progressMine: { flexDirection: "row", gap: 20 },

  progressBarSection: {
    marginTop: 12,
    marginHorizontal: 20,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressBarHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  progressBarTitle: {
    fontSize: 15,
    fontWeight: "bold",
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  progressBarSub: {
    fontSize: 12,
    marginTop: 6,
    textAlign: "right",
  },

});

export default memo(PhrasesScreen);
