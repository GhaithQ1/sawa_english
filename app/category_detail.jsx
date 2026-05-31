import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";
import { getLevelConfig, getCategoryData } from "../data/levelData";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_GAP = 12;
const CARD_WIDTH = (SCREEN_WIDTH - 32 - CARD_GAP) / 2;

export default function CategoryDetail() {
  const insets = useSafeAreaInsets();
  const { type } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [learnedWords, setLearnedWords] = useState([]);
  const [memorizedWords, setMemorizedWords] = useState([]);
  const [speakingId, setSpeakingId] = useState(null);
  const [activeTab, setActiveTab] = useState("learned");
  const [currentLevel, setCurrentLevel] = useState("A1");
  const [config, setConfig] = useState(null);

  const getLevel = async () => {
    const saved = await AsyncStorage.getItem("@selected_level");
    return saved || "A1";
  };

  useEffect(() => {
    (async () => {
      const level = await getLevel();
      setCurrentLevel(level);
      setConfig(getLevelConfig(level));
    })();
  }, []);

  const catInfo = config?.categories?.find((c) => c.key === type);
  const allData = getCategoryData(currentLevel, type) || [];

  const playAudio = async (text, id) => {
    try {
      if (speakingId !== null) await Speech.stop();
      setSpeakingId(id);
      await Speech.speak(text, { language: "en", onDone: () => setSpeakingId(null), onError: () => setSpeakingId(null) });
    } catch { setSpeakingId(null); }
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const learnedKey = `@${currentLevel}_learned_${type}`;
      const memorizedKey = `@${currentLevel}_memorized_${type}`;
      const learnedRaw = await AsyncStorage.getItem(learnedKey);
      const memorizedRaw = await AsyncStorage.getItem(memorizedKey);
      const learnedIds = learnedRaw ? Object.keys(JSON.parse(learnedRaw)) : [];
      const memorizedIds = memorizedRaw ? Object.keys(JSON.parse(memorizedRaw)) : [];
      const learned = allData.filter((item) => learnedIds.includes(String(item.id)));
      const memorized = allData.filter((item) => memorizedIds.includes(String(item.id)));
      setLearnedWords(learned);
      setMemorizedWords(memorized);
    } catch {
      setLearnedWords([]);
      setMemorizedWords([]);
    } finally {
      setLoading(false);
    }
  }, [currentLevel, type]);

  useFocusEffect(useCallback(() => { if (currentLevel) loadData(); }, [loadData, currentLevel]));

  const renderWordCard = (item, section) => {
    const isSpeaking = speakingId === item.id;
    return (
      <TouchableOpacity key={`${section}_${item.id}`} style={[styles.wordCard, isSpeaking && styles.wordCardSpeaking]} onPress={() => playAudio(item.word, item.id)} activeOpacity={0.7}>
        <Text style={styles.wordEn}>{item.word}</Text>
        <Text style={styles.wordAr}>{item.translation}</Text>
        {isSpeaking && <Ionicons name="volume-high" size={16} color="#f3c000" style={styles.speakingBadge} />}
      </TouchableOpacity>
    );
  };

  const currentItems = activeTab === "learned" ? learnedWords : memorizedWords;
  const emptyText = activeTab === "learned" ? "لا توجد كلمات متعلمة بعد" : "لا توجد كلمات معروفة بعد";

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>{catInfo?.ar || type}</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color="#f3c000" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity style={[styles.tab, activeTab === "learned" && styles.tabActive]} onPress={() => setActiveTab("learned")} activeOpacity={0.7}>
          <Ionicons name="book" size={16} color={activeTab === "learned" ? "#4caf50" : "#8a9bb0"} />
          <Text style={[styles.tabText, activeTab === "learned" && styles.tabTextActive]}>المتعلمة ({learnedWords.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === "memorized" && styles.tabActive]} onPress={() => setActiveTab("memorized")} activeOpacity={0.7}>
          <Ionicons name="ribbon" size={16} color={activeTab === "memorized" ? "#ffd700" : "#8a9bb0"} />
          <Text style={[styles.tabText, activeTab === "memorized" && styles.tabTextActive]}>المعروفة ({memorizedWords.length})</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {currentItems.length === 0 ? (
            <Text style={styles.emptyText}>{emptyText}</Text>
          ) : (
            <View style={styles.grid}>
              {currentItems.map((item) => renderWordCard(item, activeTab))}
            </View>
          )}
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
  tabBar: { flexDirection: "row", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, gap: 10 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: "#2a3643" },
  tabActive: { backgroundColor: "#1f2a35" },
  tabText: { fontSize: 13, fontWeight: "bold", color: "#8a9bb0" },
  tabTextActive: { color: "#fff" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { color: "#f3c000", fontSize: 16 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 30 },
  emptyText: { color: "#8a9bb0", fontSize: 13, textAlign: "center", marginVertical: 40 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: CARD_GAP, marginTop: 12 },
  wordCard: { width: CARD_WIDTH, backgroundColor: "#2a3643", borderRadius: 16, padding: 16, alignItems: "center", borderWidth: 1, borderColor: "#3a4655" },
  wordCardSpeaking: { borderColor: "#f3c000" },
  wordEn: { fontSize: 15, fontWeight: "bold", color: "#fff", textAlign: "center", marginBottom: 6 },
  wordAr: { fontSize: 13, color: "#8a9bb0", textAlign: "center" },
  speakingBadge: { position: "absolute", top: 8, right: 8 },
});
