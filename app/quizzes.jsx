import { useState, useCallback, useMemo, memo } from "react";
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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useToggleTheme } from "../src/theme/ThemeContext";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackScreen } from "../src/analytics";

function QuizzesScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useScreenTheme();
  const toggleTheme = useToggleTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [activeTab, setActiveTab] = useState("pending");
  const [currentLevel, setCurrentLevel] = useState("A1");
  const [streakCount, setStreakCount] = useState(0);

  const getLevel = async () => {
    const saved = await AsyncStorage.getItem("@selected_level");
    return saved || "A1";
  };

  const loadData = async () => {
    try {
      const level = await getLevel();
      setCurrentLevel(level);
      const pRaw = await AsyncStorage.getItem(`@${level}_pending_quizzes`);
      const hRaw = await AsyncStorage.getItem(`@${level}_quiz_history`);
      setPending(pRaw ? JSON.parse(pRaw) : []);
      setHistory(hRaw ? JSON.parse(hRaw) : []);
    } catch {}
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

  useFocusEffect(
    useCallback(() => {
      loadData();
      calculateStreak();
      trackScreen("quizzes");
    }, []),
  );

  const startQuiz = (q) => {
    if (q.type === "global") {
      router.push("/quiz");
    } else {
      router.push({
        pathname: "/match_quiz",
        params: { type: q.categoryKey, catName: q.categoryName },
      });
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerStreakBtn} activeOpacity={0.6}>
          <Ionicons name="flame" size={20} color={colors.flame} />
          <Text style={styles.streakText}>{streakCount}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>الاختبارات</Text>
        <TouchableOpacity onPress={toggleTheme} style={styles.headerThemeBtn} activeOpacity={0.6}>
          <Ionicons name={isDark ? "sunny-outline" : "moon-outline"} size={22} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "pending" && styles.tabActive]}
          onPress={() => setActiveTab("pending")}
          activeOpacity={0.7}
        >
          <Ionicons
            name={
              activeTab === "pending" ? "play-circle" : "play-circle-outline"
            }
            size={16}
            color={
              activeTab === "pending" ? colors.shadow : colors.textSecondary
            }
          />
          <Text
            style={[
              styles.tabText,
              activeTab === "pending" && styles.tabTextActive,
            ]}
          >
            الاختبارت المتاحة ({pending.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === "history" && { backgroundColor: colors.success },
          ]}
          onPress={() => setActiveTab("history")}
          activeOpacity={0.7}
        >
          <Ionicons
            name={
              activeTab === "history"
                ? "checkmark-done"
                : "checkmark-done-outline"
            }
            size={16}
            color={
              activeTab === "history" ? colors.shadow : colors.textSecondary
            }
          />
          <Text
            style={[
              styles.tabText,
              activeTab === "history" && styles.tabTextActive,
            ]}
          >
            الاختبارت السابقة ({history.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {activeTab === "pending" &&
          (pending.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons
                name="clipboard-outline"
                size={60}
                color={colors.border}
              />
              <Text style={styles.emptyText}>لا توجد اختبارات متاحة</Text>
            </View>
          ) : (
            pending.map((q, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.quizCard}
                onPress={() => startQuiz(q)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.quizIconWrap,
                    {
                      backgroundColor:
                        q.type === "global"
                          ? "rgba(91,155,213,0.1)"
                          : "rgba(243,192,0,0.1)",
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      q.type === "global"
                        ? "school-outline"
                        : "git-compare-outline"
                    }
                    size={24}
                    color={q.type === "global" ? colors.blue : colors.accent}
                  />
                </View>
                <View style={styles.quizInfo}>
                  <Text style={styles.quizTitle}>
                    {q.type === "global"
                      ? "اختبار عام"
                      : `اختبار توصيل - ${q.categoryName}`}
                  </Text>
                  <Text style={styles.quizDate}>{q.date}</Text>
                </View>
                <Ionicons
                  name="arrow-forward"
                  size={20}
                  color={colors.accent}
                />
              </TouchableOpacity>
            ))
          ))}

        {activeTab === "history" &&
          (history.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons
                name="hourglass-outline"
                size={60}
                color={colors.border}
              />
              <Text style={styles.emptyText}>لا توجد اختبارات سابقة</Text>
            </View>
          ) : (
            [...history].reverse().map((q, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.historyCard}
                onPress={() => {
                  if (q.type === "global") {
                    router.push("/quiz");
                  } else {
                    router.push({
                      pathname: "/match_quiz",
                      params: { type: q.categoryKey, catName: q.categoryName },
                    });
                  }
                }}
                activeOpacity={0.7}
              >
                <View style={styles.historyIconWrap}>
                  <Ionicons
                    name={
                      q.type === "global"
                        ? "school-outline"
                        : "git-compare-outline"
                    }
                    size={20}
                    color={q.type === "global" ? colors.blue : colors.accent}
                  />
                </View>
                <View style={styles.historyInfo}>
                  <Text style={styles.historyTitle}>
                    {q.type === "global"
                      ? "اختبار عام"
                      : `توصيل - ${q.categoryName}`}
                  </Text>
                  <Text style={styles.historyDate}>{q.date}</Text>
                  <Text style={styles.historyScore}>
                    {q.correctFirstTry != null
                      ? `${q.score}/${q.total} (${q.correctFirstTry} من أول مرة)`
                      : `${q.score}/${q.total}`}
                  </Text>
                </View>
                <View style={styles.historyXp}>
                  <Text style={styles.historyXpText}>{q.xpEarned}</Text>
                  <Text style={styles.historyXpLabel}>XP</Text>
                </View>
              </TouchableOpacity>
            ))
          ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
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
    headerStreakBtn: {
      position: "absolute",
      left: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    streakText: {
      fontSize: 14,
      fontWeight: "bold",
      color: colors.flame,
    },
    tabBar: {
      flexDirection: "row",
      paddingHorizontal: 10,
      paddingTop: 12,
      paddingBottom: 4,
      gap: 10,
      marginBottom: 20,
    },
    tab: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: "transparent",
      borderWidth: 1,
      borderColor: colors.border,
    },
    tabActive: { backgroundColor: colors.accent },
    tabText: { fontSize: 13, fontWeight: "bold", color: colors.textSecondary },
    tabTextActive: { color: colors.quizzes },
    scrollContent: { paddingHorizontal: 10, paddingBottom: 10 },
    empty: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 80,
      gap: 12,
    },
    emptyText: { fontSize: 16, color: colors.textMuted },
    quizCard: {
      flexDirection: "row",
      alignItems: "center",
     
      borderRadius: 12,
      padding: 14,
      marginBottom: 10,
      gap: 12,
  backgroundColor: colors.card,

  borderWidth: 1,
  borderColor: colors.border,
 borderRadius: 12,

  shadowColor: "#000",
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.08,
  shadowRadius: 8,

  elevation: 0.5,
    },
    quizIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    quizInfo: { flex: 1 },
    quizTitle: { fontSize: 14, fontWeight: "bold", color: colors.textPrimary },
    quizDate: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
    historyCard: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: 12,
      padding: 14,
      marginBottom: 8,
      gap: 12,
  backgroundColor: colors.card,

  borderWidth: 1,
  borderColor: colors.border,
 borderRadius: 12,

  shadowColor: "#000",
  shadowOffset: {
    width: 0,
    height: 2,
  },
  shadowOpacity: 0.08,
  shadowRadius: 8,

  elevation: 0.5,
    },
    historyIconWrap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: "rgba(255,255,255,0.05)",
      justifyContent: "center",
      alignItems: "center",
    },
    historyInfo: { flex: 1 },
    historyTitle: {
      fontSize: 13,
      fontWeight: "bold",
      color: colors.textPrimary,
    },
    historyDate: { fontSize: 10, color: colors.textMuted, marginTop: 1 },
    historyScore: { fontSize: 11, color: colors.textTertiary, marginTop: 2 },
    historyXp: { alignItems: "center" },
    historyXpText: { fontSize: 18, fontWeight: "bold", color: colors.warning },
    historyXpLabel: { fontSize: 9, color: colors.textSecondary },
  });

export default memo(QuizzesScreen);
