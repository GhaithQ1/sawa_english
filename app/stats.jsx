import { View, Text, ScrollView, TouchableOpacity, Modal, ActivityIndicator, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useState, useCallback, useMemo, memo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getXpProgress } from "../data/levels";
import { getLevelConfig, getCategoryData } from "../data/levelData";
import { useToggleTheme } from "../src/theme/ThemeContext";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackScreen } from "../src/analytics";
import { getCatSRCounts, getDueCount } from "../src/spacedRepetition";

function StatsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useScreenTheme();
  const toggleTheme = useToggleTheme();
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [dailyData, setDailyData] = useState([]);
  const [streakCount, setStreakCount] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [xpData, setXpData] = useState(null);
  const [currentLevel, setCurrentLevel] = useState("A1");
  const [config, setConfig] = useState(null);
  const [showStreakTip, setShowStreakTip] = useState(false);

  const styles = useMemo(() => createStyles(colors), [colors]);

  const getLevel = async () => {
    const saved = await AsyncStorage.getItem("@selected_level");
    return saved || "A1";
  };

  const loadDailyProgress = async () => {
    try {
      const days = [];
      const dayNames = [
        "الأحد",
        "الإثنين",
        "الثلاثاء",
        "الأربعاء",
        "الخميس",
        "الجمعة",
        "السبت",
      ];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = `progress_${d.toISOString().split("T")[0]}`;
        const data = await AsyncStorage.getItem(key);
        const parsed = data ? JSON.parse(data) : { learned: 0, memorized: 0 };
        days.push({
          ...parsed,
          total: (parsed.learned || 0) + (parsed.memorized || 0),
          dayName: dayNames[d.getDay()],
        });
      }
      return days;
    } catch {
      return [];
    }
  };

  const calculateStreak = async () => {
    try {
      let streak = 0;
      const today = new Date();
      for (let i = 0; i < 365; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const key = `progress_${d.toISOString().split("T")[0]}`;
        const data = await AsyncStorage.getItem(key);
        if (data && JSON.parse(data).learned > 0) streak++;
        else break;
      }
      return streak;
    } catch {
      return 0;
    }
  };

  const loadAllStats = async () => {
    try {
      setLoading(true);
      const level = await getLevel();
      setCurrentLevel(level);
      const cfg = getLevelConfig(level);
      setConfig(cfg);

      const statsData = {};
      for (const cat of cfg.categories) {
        const catData = getCategoryData(level, cat.key);
        const total = catData.length;
        const catSr = await getCatSRCounts(level, cat.key);

        const totalInSr = catSr.learning + catSr.known + catSr.mastered + catSr.hard;
        statsData[cat.key] = {
          learned: totalInSr,
          memorized: catSr.known + catSr.mastered,
          total,
          learnedPercent: total > 0 ? (totalInSr / total) * 100 : 0,
          memorizedPercent: total > 0 ? (catSr.mastered / total) * 100 : 0,
        };
      }
      setStats(statsData);

      const daily = await loadDailyProgress();
      const streak = await calculateStreak();
      const due = await getDueCount(level);
      setDailyData(daily);
      setStreakCount(streak);
      setReviewCount(due);

      const xpRaw = await AsyncStorage.getItem("@user_xp");
      const xp = xpRaw ? parseInt(xpRaw, 10) : 0;
      setXpData(getXpProgress(xp));

      setLoading(false);
    } catch {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadAllStats();
      trackScreen("stats");
    }, []),
  );

  const totalLearned = Object.values(stats).reduce((s, c) => s + c.learned, 0);
  const totalMemorized = Object.values(stats).reduce(
    (s, c) => s + c.memorized,
    0,
  );
  const totalAll = Object.values(stats).reduce((s, c) => s + c.total, 0);

  const sortedByPercent = config
    ? Object.entries(stats)
        .map(([key, s]) => ({
          key,
          ...s,
          name: config.categories.find((c) => c.key === key)?.ar || key,
        }))
        .sort((a, b) => b.learnedPercent - a.learnedPercent)
    : [];
  const best = sortedByPercent[0];
  const worst = sortedByPercent[sortedByPercent.length - 1];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity style={styles.headerStreakBtn} activeOpacity={0.6}>
            <Ionicons name="flame" size={20} color={colors.flame} />
            <Text style={styles.streakText}>{streakCount}</Text>
          </TouchableOpacity>
          {reviewCount > 0 && (
            <TouchableOpacity
              style={styles.headerNotifBtn}
              onPress={() => router.push("/review")}
              activeOpacity={0.6}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.accent} />
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{reviewCount}</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.headerTitle}>الملف الشخصي</Text>
        <TouchableOpacity onPress={toggleTheme} style={styles.headerThemeBtn} activeOpacity={0.6}>
          <Ionicons name={isDark ? "sunny-outline" : "moon-outline"} size={22} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
          <TouchableOpacity
            style={styles.changeLevelBtn}
            onPress={() => router.push("/change_level")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="swap-horizontal-outline"
              size={18}
              color={colors.accent}
            />
            <Text style={styles.changeLevelText}>
              المستوى الحالي: {currentLevel}{" "}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={colors.accent} />
          </TouchableOpacity>

          <View style={styles.summaryRow}>
            <TouchableOpacity
              style={styles.summaryCard}
              activeOpacity={0.7}
              onPress={() =>
                router.push({
                  pathname: "/all_words",
                  params: { type: "learned", level: currentLevel },
                })
              }
            >
              <Ionicons
                name="school-outline"
                size={24}
                color={colors.success}
              />
              <Text style={styles.summaryNum}>{totalLearned}</Text>
              <Text style={styles.summaryLabel}>الكلمات التي تعلمتها</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.summaryCard}
              activeOpacity={0.7}
              onPress={() =>
                router.push({
                  pathname: "/all_words",
                  params: { type: "memorized", level: currentLevel },
                })
              }
            >
              <Ionicons
                name="ribbon-outline"
                size={24}
                color={colors.warning}
              />
              <Text style={styles.summaryNum}>{totalMemorized}</Text>
              <Text style={styles.summaryLabel}>الكلمات التي اعرفها</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.summaryCard}
              onPress={() => setShowStreakTip(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="flame" size={24} color={colors.flame} />
              <View style={{ alignItems: "center" }}>
                <Text style={styles.summaryNum}>{streakCount}</Text>
                <Text style={styles.summaryLabel}>أيام التعلم</Text>
              </View>
            </TouchableOpacity>
          </View>

          <Modal
            visible={showStreakTip}
            transparent
            animationType="fade"
            onRequestClose={() => setShowStreakTip(false)}
          >
            <TouchableOpacity
              style={{
                flex: 1,
                backgroundColor: colors.overlay,
                justifyContent: "center",
                alignItems: "center",
              }}
              activeOpacity={1}
              onPress={() => setShowStreakTip(false)}
            >
              <View
                style={{
                  backgroundColor: colors.cardAlt,
                  borderRadius: 16,
                  padding: 24,
                  marginHorizontal: 32,
                  maxWidth: 360,
                }}
              >
                <View
                  style={{
                    flexDirection: "row-reverse",
                    alignItems: "center",
                    marginBottom: 12,
                    gap: 8,
                  }}
                >
                  <Text
                    style={{
                      color: colors.textPrimary,
                      fontSize: 18,
                      fontWeight: "700",
                    }}
                  >
                    التسلسل اليومي
                  </Text>
                    <Ionicons name="flame" size={24} color={colors.flame} />
                </View>
                <Text
                  style={{
                    color: colors.textTertiary,
                    fontSize: 14,
                    lineHeight: 22,
                    textAlign: "right",
                  }}
                >
                  يظهر هذا الرقم عدد الأيام المتتالية التي تعلمت فيها كلمة واحدة
                  على الأقل. إذا فاتك يوم دون تعلم أي كلمة، سيعود العداد إلى
                  الصفر.
                </Text>
                <TouchableOpacity
                  style={{
                    backgroundColor: colors.accent,
                    borderRadius: 12,
                    paddingVertical: 12,
                    alignItems: "center",
                    marginTop: 20,
                  }}
                  onPress={() => setShowStreakTip(false)}
                >
                  <Text
                    style={{
                      color: colors.textOnAccent,
                      fontSize: 16,
                      fontWeight: "700",
                    }}
                  >
                    حسناً
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Modal>

       

          {xpData && (
            <View style={styles.xpCard}>
              <View style={styles.xpHeader}>
                <View
                  style={[
                    styles.xpIconWrap,
                    { backgroundColor: `${colors.warning}26` },
                  ]}
                >
                  <Ionicons
                    name="diamond-outline"
                    size={22}
                    color={colors.warning}
                  />
                </View>
                <View style={styles.xpInfo}>
                  <Text style={styles.xpLevel}>
                    المستوى {xpData.current.level} - {xpData.current.title}
                  </Text>
                  {xpData.next && (
                    <Text style={styles.xpCount}>
                      {xpData.xpInLevel}/{xpData.xpNeeded} XP
                    </Text>
                  )}
                </View>
              </View>
              {xpData.next && (
                <View style={styles.xpBarBg}>
                  <View
                    style={[styles.xpBarFill, { width: xpData.progress + "%" }]}
                  />
                </View>
              )}
            </View>
          )}

          {best && worst && best.key !== worst.key && (
            <View style={styles.bestWorstRow}>
              <Ionicons name="trending-up" size={16} color={colors.success} />
              <Text style={styles.bwText}>
                {best.name} {Math.round(best.learnedPercent)}%
              </Text>
              <View
                style={[styles.bwDot, { backgroundColor: colors.border }]}
              />
              <Ionicons
                name="trending-down"
                size={14}
                color={colors.errorLight}
              />
              <Text style={styles.bwText}>
                {worst.name} {Math.round(worst.learnedPercent)}%
              </Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>التقدم اليومي</Text>
          {dailyData.length > 0 && (
            <View style={styles.chartCard}>
              <View style={styles.chartRow}>
                {dailyData.map((day, idx) => {
                  const maxVal = Math.max(...dailyData.map((d) => d.total), 1);
                  const barPx = Math.max(
                    Math.round((day.total / maxVal) * 40),
                    3,
                  );
                  return (
                    <View key={idx} style={styles.chartBarWrap}>
                      <View style={[styles.chartBar, { height: barPx }]} />
                      <Text style={styles.chartBarLabel}>{day.dayName}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          <Text style={styles.sectionTitle}>التقدم حسب التصنيف</Text>

          {config &&
            config.categories.map((cat) => {
              const s = stats[cat.key] || {
                learned: 0,
                memorized: 0,
                total: 0,
                learnedPercent: 0,
                memorizedPercent: 0,
              };
              const lPct = Math.round(s.learnedPercent);
              const mPct = Math.round(s.memorizedPercent);
              return (
                <TouchableOpacity
                  key={cat.key}
                  style={styles.catCard}
                  onPress={() =>
                    router.push({
                      pathname: "/category_detail",
                      params: { type: cat.key },
                    })
                  }
                  activeOpacity={0.7}
                >
                  <View style={styles.catHeader}>
                    <Text style={styles.catCounts}>
                      {s.learned + s.memorized}/{s.total}
                    </Text>
                    <View style={styles.catNameGroup}>
                      <Ionicons
                        name={cat.icon}
                        size={20}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.catName}>{cat.ar}</Text>
                    </View>
                  </View>
                  <View style={styles.progressRow}>
                    <View style={styles.progressBg}>
                      <View
                        style={[
                          styles.progressFillLearn,
                          { width: lPct + "%" },
                        ]}
                      />
                    </View>
                    <Text style={styles.progressLabel}>تعلم {lPct}%</Text>
                  </View>
                  <View style={styles.progressRow}>
                    <View style={styles.progressBg}>
                      <View
                        style={[styles.progressFillMem, { width: mPct + "%" }]}
                      />
                    </View>
                    <Text style={styles.progressLabel}>عرف {mPct}%</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerSpacer: { width: 32 },
  headerTitle: {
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
    gap: 4,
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
  scrollContent: { paddingHorizontal: 10, paddingBottom: 20, paddingTop: 4 },
  changeLevelBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 6,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 0.5,
  },
  changeLevelText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "bold",
    color: colors.textPrimary,
    textAlign: "center",
    marginHorizontal: 8,
  },
  summaryRow: { flexDirection: "row", gap: 10, marginTop: 8 },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal:4,
    paddingVertical:6,
    alignItems: "center",
    gap: 4,
      borderWidth: 1,
  borderColor: colors.border,
  shadowColor: "#000",
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.08,
  shadowRadius: 8,

  elevation: 0.5,
  },
  summaryNum: { fontSize: 18, fontWeight: "bold", color: colors.textPrimary },
  summaryLabel: { fontSize: 11, color: colors.textSecondary,textAlign:'center' },
  levelTitle: {
    fontSize: 14,
    color: colors.accent,
    textAlign: "center",
    marginTop: 12,
    fontWeight: "bold",
  },
  xpCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
      borderWidth: 1,
  borderColor: colors.border,
  shadowColor: "#000",
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.08,
  shadowRadius: 8,

  elevation: 0.5,
  },
  xpHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  xpIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  xpInfo: { flex: 1, alignItems: "flex-end" },
  xpLevel: {
    fontSize: 14,
    color: colors.warning,
    fontWeight: "bold",
    textAlign: "right",
  },
  xpCount: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: "right",
  },
  xpBarBg: {
    height: 4,
    backgroundColor: colors.progressTrack,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 10,
  },
  xpBarFill: {
    height: "100%",
    backgroundColor: colors.warning,
    borderRadius: 2,
  },
  bestWorstRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
    backgroundColor: colors.card,
    borderRadius: 10,
    paddingVertical: 10,
      borderWidth: 1,
  borderColor: colors.border,
  shadowColor: "#000",
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.08,
  shadowRadius: 8,

  elevation: 0.5,
  },
  bwText: { fontSize: 12, color: colors.textTertiary },
  bwDot: { width: 3, height: 3, borderRadius: 1.5 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: colors.accent,
    marginTop: 10,
    marginBottom: 5,
    textAlign: "right",
  },
  chartCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
      borderWidth: 1,
  borderColor: colors.border,
  shadowColor: "#000",
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.08,
  shadowRadius: 8,

  elevation: 0.5,
  },
  chartRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 46,
    gap: 4,
  },
  chartBarWrap: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  chartBar: {
    width: "100%",
    backgroundColor: colors.accent,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  chartBarLabel: {
    fontSize: 8,
    color: colors.textSecondary,
    marginTop: 3,
    textAlign: "center",
  },
  catCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
      borderWidth: 1,
  borderColor: colors.border,
  shadowColor: "#000",
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.08,
  shadowRadius: 8,

  elevation: 0.5,
  },
  catHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  catNameGroup: { flexDirection: "row", alignItems: "center", gap: 6 },
  catName: { fontSize: 14, fontWeight: "bold", color: colors.textPrimary },
  catCounts: { fontSize: 11, color: colors.textSecondary },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 5,
  },
  progressLabel: {
    fontSize: 11,
    color: colors.textTertiary,
    textAlign: "right",
  },
  progressBg: {
    flex: 1,
    height: 4,
    backgroundColor: colors.progressTrack,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFillLearn: {
    height: "100%",
    backgroundColor: colors.success,
    borderRadius: 2,
  },
  progressFillMem: {
    height: "100%",
    backgroundColor: colors.warning,
    borderRadius: 2,
  },

});

export default memo(StatsScreen);
