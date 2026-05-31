import { useState, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function QuizzesScreen() {
  const insets = useSafeAreaInsets();
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [activeTab, setActiveTab] = useState("pending");
  const [currentLevel, setCurrentLevel] = useState("A1");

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

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const startQuiz = (q) => {
    if (q.type === "global") {
      router.push("/quiz");
    } else {
      router.push({ pathname: "/match_quiz", params: { type: q.categoryKey, catName: q.categoryName } });
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>الاختبارات</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color="#f3c000" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity style={[styles.tab, activeTab === "pending" && styles.tabActive]} onPress={() => setActiveTab("pending")} activeOpacity={0.7}>
          <Ionicons name="play-circle-outline" size={16} color={activeTab === "pending" ? "#4caf50" : "#8a9bb0"} />
          <Text style={[styles.tabText, activeTab === "pending" && styles.tabTextActive]}>الاختبارت المتاحة ({pending.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === "history" && styles.tabActive]} onPress={() => setActiveTab("history")} activeOpacity={0.7}>
          <Ionicons name="checkmark-done-outline" size={16} color={activeTab === "history" ? "#ffd700" : "#8a9bb0"} />
          <Text style={[styles.tabText, activeTab === "history" && styles.tabTextActive]}>الاختبارت السابقة ({history.length})</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {activeTab === "pending" && (
          pending.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="clipboard-outline" size={60} color="#3a4655" />
              <Text style={styles.emptyText}>لا توجد اختبارات متاحة</Text>
            </View>
          ) : (
            pending.map((q, idx) => (
              <TouchableOpacity key={idx} style={styles.quizCard} onPress={() => startQuiz(q)} activeOpacity={0.7}>
                <View style={[styles.quizIconWrap, { backgroundColor: q.type === "global" ? "rgba(91,155,213,0.1)" : "rgba(243,192,0,0.1)" }]}>
                  <Ionicons name={q.type === "global" ? "school-outline" : "git-compare-outline"} size={24} color={q.type === "global" ? "#5b9bd5" : "#f3c000"} />
                </View>
                <View style={styles.quizInfo}>
                  <Text style={styles.quizTitle}>{q.type === "global" ? "اختبار عام" : `اختبار توصيل - ${q.categoryName}`}</Text>
                  <Text style={styles.quizDate}>{q.date}</Text>
                </View>
                <Ionicons name="arrow-forward" size={20} color="#f3c000" />
              </TouchableOpacity>
            ))
          )
        )}

        {activeTab === "history" && (
          history.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="hourglass-outline" size={60} color="#3a4655" />
              <Text style={styles.emptyText}>لا توجد اختبارات سابقة</Text>
            </View>
          ) : (
            [...history].reverse().map((q, idx) => (
              <TouchableOpacity key={idx} style={styles.historyCard} onPress={() => {
                if (q.type === "global") { router.push("/quiz"); }
                else { router.push({ pathname: "/match_quiz", params: { type: q.categoryKey, catName: q.categoryName } }); }
              }} activeOpacity={0.7}>
                <View style={styles.historyIconWrap}>
                  <Ionicons name={q.type === "global" ? "school-outline" : "git-compare-outline"} size={20} color={q.type === "global" ? "#5b9bd5" : "#f3c000"} />
                </View>
                <View style={styles.historyInfo}>
                  <Text style={styles.historyTitle}>{q.type === "global" ? "اختبار عام" : `توصيل - ${q.categoryName}`}</Text>
                  <Text style={styles.historyDate}>{q.date}</Text>
                  <Text style={styles.historyScore}>{q.correctFirstTry != null ? `${q.score}/${q.total} (${q.correctFirstTry} من أول مرة)` : `${q.score}/${q.total}`}</Text>
                </View>
                <View style={styles.historyXp}>
                  <Text style={styles.historyXpText}>{q.xpEarned}</Text>
                  <Text style={styles.historyXpLabel}>XP</Text>
                </View>
              </TouchableOpacity>
            ))
          )
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#202c39" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#2a3643" },
  headerSpacer: { width: 32 },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "bold", color: "#f3c000", textAlign: "center" },
  tabBar: { flexDirection: "row", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, gap: 10, marginBottom: 20 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: "#2a3643" },
  tabActive: { backgroundColor: "#1f2a35" },
  tabText: { fontSize: 13, fontWeight: "bold", color: "#8a9bb0" },
  tabTextActive: { color: "#fff" },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 30 },
  empty: { alignItems: "center", justifyContent: "center", paddingVertical: 80, gap: 12 },
  emptyText: { fontSize: 16, color: "#5a6a7a" },
  quizCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#2a3643", borderRadius: 12, padding: 14, marginBottom: 10, gap: 12, shadowColor: "#000000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 2 },
  quizIconWrap: { width: 44, height: 44, borderRadius: 22, justifyContent: "center", alignItems: "center" },
  quizInfo: { flex: 1 },
  quizTitle: { fontSize: 14, fontWeight: "bold", color: "#fff" },
  quizDate: { fontSize: 11, color: "#8a9bb0", marginTop: 2 },
  historyCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#2a3643", borderRadius: 12, padding: 14, marginBottom: 8, gap: 12, shadowColor: "#000000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 2 },
  historyIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.05)", justifyContent: "center", alignItems: "center" },
  historyInfo: { flex: 1 },
  historyTitle: { fontSize: 13, fontWeight: "bold", color: "#fff" },
  historyDate: { fontSize: 10, color: "#5a6a7a", marginTop: 1 },
  historyScore: { fontSize: 11, color: "#c0c0c0", marginTop: 2 },
  historyXp: { alignItems: "center" },
  historyXpText: { fontSize: 18, fontWeight: "bold", color: "#ffd700" },
  historyXpLabel: { fontSize: 9, color: "#8a9bb0" },
});
