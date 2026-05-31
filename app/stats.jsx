import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useState, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getXpProgress } from "../data/levels";
import { getLevelConfig, getCategoryData } from "../data/levelData";

export default function StatsScreen() {
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [dailyData, setDailyData] = useState([]);
  const [streakCount, setStreakCount] = useState(0);
  const [xpData, setXpData] = useState(null);
  const [currentLevel, setCurrentLevel] = useState("A1");
  const [config, setConfig] = useState(null);

  const getLevel = async () => {
    const saved = await AsyncStorage.getItem("@selected_level");
    return saved || "A1";
  };

  const loadDailyProgress = async () => {
    try {
      const days = [];
      const dayNames = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = `progress_${d.toISOString().split("T")[0]}`;
        const data = await AsyncStorage.getItem(key);
        const parsed = data ? JSON.parse(data) : { learned: 0, memorized: 0 };
        days.push({ ...parsed, total: (parsed.learned || 0) + (parsed.memorized || 0), dayName: dayNames[d.getDay()] });
      }
      return days;
    } catch { return []; }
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
    } catch { return 0; }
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
        const learnedKey = `@${level}_learned_${cat.key}`;
        const memorizedKey = `@${level}_memorized_${cat.key}`;
        const catData = getCategoryData(level, cat.key);
        const total = catData.length;

        const learnedData = await AsyncStorage.getItem(learnedKey);
        const memorizedData = await AsyncStorage.getItem(memorizedKey);
        const learnedCount = learnedData ? Object.keys(JSON.parse(learnedData)).length : 0;
        const memorizedCount = memorizedData ? Object.keys(JSON.parse(memorizedData)).length : 0;

        statsData[cat.key] = { learned: learnedCount, memorized: memorizedCount, total, learnedPercent: total > 0 ? (learnedCount / total) * 100 : 0, memorizedPercent: total > 0 ? (memorizedCount / total) * 100 : 0 };
      }
      setStats(statsData);

      const daily = await loadDailyProgress();
      const streak = await calculateStreak();
      setDailyData(daily);
      setStreakCount(streak);

      const xpRaw = await AsyncStorage.getItem("@user_xp");
      const xp = xpRaw ? parseInt(xpRaw, 10) : 0;
      setXpData(getXpProgress(xp));

      setLoading(false);
    } catch { setLoading(false); }
  };

  useFocusEffect(useCallback(() => { loadAllStats(); }, []));

  const totalLearned = Object.values(stats).reduce((s, c) => s + c.learned, 0);
  const totalMemorized = Object.values(stats).reduce((s, c) => s + c.memorized, 0);
  const totalAll = Object.values(stats).reduce((s, c) => s + c.total, 0);

  const sortedByPercent = config
    ? Object.entries(stats).map(([key, s]) => ({ key, ...s, name: config.categories.find(c => c.key === key)?.ar || key })).sort((a, b) => b.learnedPercent - a.learnedPercent)
    : [];
  const best = sortedByPercent[0];
  const worst = sortedByPercent[sortedByPercent.length - 1];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>الملف الشخصي</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color="#f3c000" />
        </TouchableOpacity>
      </View>

      <View style={styles.levelSwitcher}>
        {["A1", "A2", "A3", "A4"].map((lv) => {
          const cfg = getLevelConfig(lv);
          const active = lv === currentLevel;
          return (
            <TouchableOpacity
              key={lv}
              style={[styles.levelBtn, active && styles.levelBtnActive, cfg.disabled && styles.levelBtnDisabled]}
              onPress={async () => {
                if (cfg.disabled) return;
                await AsyncStorage.setItem("@selected_level", lv);
                setCurrentLevel(lv);
                setConfig(getLevelConfig(lv));
                loadAllStats();
              }}
              activeOpacity={0.7}
            >
              <Text style={[styles.levelBtnText, active && styles.levelBtnTextActive, cfg.disabled && styles.levelBtnTextDisabled]}>
                {lv}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Ionicons name="school-outline" size={22} color="#4caf50" />
              <Text style={styles.summaryNum}>{totalLearned}</Text>
              <Text style={styles.summaryLabel}>الكلمات التي تعلمتها</Text>
            </View>
            <View style={styles.summaryCard}>
              <Ionicons name="ribbon-outline" size={22} color="#ffd700" />
              <Text style={styles.summaryNum}>{totalMemorized}</Text>
              <Text style={styles.summaryLabel}>الكلمات التي اعرفها</Text>
            </View>
            <View style={styles.summaryCard}>
              <Ionicons name="flame" size={22} color="#ff6b35" />
              <Text style={styles.summaryNum}>{streakCount}</Text>
              <Text style={styles.summaryLabel}>يوم</Text>
            </View>
          </View>

          {config && (
            <Text style={styles.levelTitle}>مستوى {config.name} - {config.title}</Text>
          )}

          {xpData && (
            <View style={styles.xpCard}>
              <View style={styles.xpHeader}>
                <View style={styles.xpIconWrap}>
                  <Ionicons name="diamond-outline" size={22} color="#ffd700" />
                </View>
                <View style={styles.xpInfo}>
                  <Text style={styles.xpLevel}>المستوى {xpData.current.level} - {xpData.current.title}</Text>
                  {xpData.next && <Text style={styles.xpCount}>{xpData.xpInLevel}/{xpData.xpNeeded} XP</Text>}
                </View>
              </View>
              {xpData.next && (
                <View style={styles.xpBarBg}>
                  <View style={[styles.xpBarFill, { width: xpData.progress + "%" }]} />
                </View>
              )}
            </View>
          )}

          {best && worst && best.key !== worst.key && (
            <View style={styles.bestWorstRow}>
              <Ionicons name="trending-up" size={16} color="#4caf50" />
              <Text style={styles.bwText}>{best.name} {Math.round(best.learnedPercent)}%</Text>
              <View style={styles.bwDot} />
              <Ionicons name="trending-down" size={14} color="#ff6b6b" />
              <Text style={styles.bwText}>{worst.name} {Math.round(worst.learnedPercent)}%</Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>التقدم اليومي</Text>
          {dailyData.length > 0 && (
            <View style={styles.chartCard}>
              <View style={styles.chartRow}>
                {dailyData.map((day, idx) => {
                  const maxVal = Math.max(...dailyData.map((d) => d.total), 1);
                  const barPx = Math.max(Math.round((day.total / maxVal) * 40), 3);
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

          {config && config.categories.map((cat) => {
            const s = stats[cat.key] || { learned: 0, memorized: 0, total: 0, learnedPercent: 0, memorizedPercent: 0 };
            const lPct = Math.round(s.learnedPercent);
            const mPct = Math.round(s.memorizedPercent);
            return (
              <TouchableOpacity
                key={cat.key}
                style={styles.catCard}
                onPress={() => router.push({ pathname: "/category_detail", params: { type: cat.key } })}
                activeOpacity={0.7}
              >
                <View style={styles.catHeader}>
                  <Text style={styles.catCounts}>{s.learned + s.memorized}/{s.total}</Text>
                  <View style={styles.catNameGroup}>
                    <Ionicons name={cat.icon} size={20} color="#8a9bb0" />
                    <Text style={styles.catName}>{cat.ar}</Text>
                  </View>
                </View>
                <View style={styles.progressRow}>
                  <View style={styles.progressBg}>
                    <View style={[styles.progressFillLearn, { width: lPct + "%" }]} />
                  </View>
                  <Text style={styles.progressLabel}>تعلم {lPct}%</Text>
                </View>
                <View style={styles.progressRow}>
                  <View style={styles.progressBg}>
                    <View style={[styles.progressFillMem, { width: mPct + "%" }]} />
                  </View>
                  <Text style={styles.progressLabel}>عرف {mPct}%</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#202c39" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#2a3643" },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "bold", color: "#f3c000", textAlign: "center" },
  headerSpacer: { width: 32 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { color: "#f3c000", fontSize: 16 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 30 },
  summaryRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  summaryCard: { flex: 1, backgroundColor: "#2a3643", borderRadius: 12, padding: 12, alignItems: "center", gap: 4, shadowColor: "#000000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 2 },
  summaryNum: { fontSize: 22, fontWeight: "bold", color: "#fff" },
  summaryLabel: { fontSize: 11, color: "#8a9bb0" },
  levelTitle: { fontSize: 14, color: "#f3c000", textAlign: "center", marginTop: 12, fontWeight: "bold" },
  xpCard: { backgroundColor: "#2a3643", borderRadius: 12, padding: 14, marginTop: 12, shadowColor: "#000000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 2 },
  xpHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  xpIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,215,0,0.15)", justifyContent: "center", alignItems: "center" },
  xpInfo: { flex: 1, alignItems: "flex-end" },
  xpLevel: { fontSize: 14, color: "#ffd700", fontWeight: "bold", textAlign: "right" },
  xpCount: { fontSize: 12, color: "#8a9bb0", marginTop: 2, textAlign: "right" },
  xpBarBg: { height: 4, backgroundColor: "#1a1f2e", borderRadius: 2, overflow: "hidden", marginTop: 10 },
  xpBarFill: { height: "100%", backgroundColor: "#ffd700", borderRadius: 2 },
  bestWorstRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12, backgroundColor: "#2a3643", borderRadius: 10, paddingVertical: 10, shadowColor: "#000000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 2 },
  bwText: { fontSize: 12, color: "#c0c0c0" },
  bwDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: "#3a4655" },
  sectionTitle: { fontSize: 15, fontWeight: "bold", color: "#f3c000", marginTop: 10, marginBottom: 5, textAlign: "right" },
  chartCard: { backgroundColor: "#2a3643", borderRadius: 12, padding: 14, shadowColor: "#000000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 2 },
  chartRow: { flexDirection: "row", alignItems: "flex-end", height: 46, gap: 4 },
  chartBarWrap: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  chartBar: { width: "100%", backgroundColor: "#f3c000", borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  chartBarLabel: { fontSize: 8, color: "#8a9bb0", marginTop: 3, textAlign: "center" },
  catCard: { backgroundColor: "#2a3643", borderRadius: 12, padding: 14, marginBottom: 10, shadowColor: "#000000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 2 },
  catHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  catNameGroup: { flexDirection: "row", alignItems: "center", gap: 6 },
  catName: { fontSize: 14, fontWeight: "bold", color: "#fff" },
  catCounts: { fontSize: 11, color: "#8a9bb0" },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 5 },
  progressLabel: { fontSize: 11, color: "#c0c0c0", textAlign: "right" },
  progressBg: { flex: 1, height: 4, backgroundColor: "#1a1f2e", borderRadius: 2, overflow: "hidden" },
  progressFillLearn: { height: "100%", backgroundColor: "#4caf50", borderRadius: 2 },
  progressFillMem: { height: "100%", backgroundColor: "#ffd700", borderRadius: 2 },
  levelSwitcher: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  levelBtn: { flex: 1, backgroundColor: "#2a3643", borderRadius: 10, paddingVertical: 10, alignItems: "center", borderWidth: 1.5, borderColor: "transparent" },
  levelBtnActive: { borderColor: "#f3c000", backgroundColor: "#2f3d4d" },
  levelBtnDisabled: { opacity: 0.4 },
  levelBtnText: { fontSize: 14, fontWeight: "bold", color: "#8a9bb0" },
  levelBtnTextActive: { color: "#f3c000" },
  levelBtnTextDisabled: { color: "#3a4655" },
});
