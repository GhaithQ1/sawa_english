import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useState, useEffect, useCallback, useMemo } from "react";
import * as Speech from "expo-speech";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLevelConfig, getCategoryData } from "../data/levelData";
import { trackScreen } from "../src/analytics";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { getWordsByCatKey } from "../src/spacedRepetition";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";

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
      await Speech.speak(text, {
        language: "en",
        onDone: () => setSpeakingId(null),
        onError: () => setSpeakingId(null),
      });
    } catch {
      setSpeakingId(null);
    }
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const srWords = await getWordsByCatKey(currentLevel, type);
      const learning = [];
      const mastered = [];
      for (const sw of srWords) {
        const found = allData.find((d) => d.id === sw.wordId);
        if (!found) continue;
        if (sw.state === "mastered" || sw.state === "known") mastered.push(found);
        else learning.push(found);
      }
      setLearnedWords(learning);
      setMemorizedWords(mastered);
    } catch {
      setLearnedWords([]);
      setMemorizedWords([]);
    } finally {
      setLoading(false);
    }
  }, [currentLevel, type, allData]);

  useFocusEffect(
    useCallback(() => {
      if (currentLevel) loadData();
      trackScreen("category_detail");
    }, [loadData, currentLevel]),
  );

  const { colors } = useScreenTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const renderWordCard = (item, section) => {
    const isSpeaking = speakingId === item.id;
    return (
      <TouchableOpacity
        key={`${section}_${item.id}`}
        style={[styles.wordCard, isSpeaking && styles.wordCardSpeaking]}
        onPress={() => playAudio(item.word, item.id)}
        activeOpacity={0.7}
      >
        <Text style={styles.wordEn}>{item.word}</Text>
        <Text style={styles.wordAr}>{item.translation}</Text>
        {isSpeaking && (
          <Ionicons
            name="volume-high"
            size={16}
            color={colors.accent}
            style={styles.speakingBadge}
          />
        )}
      </TouchableOpacity>
    );
  };

  const currentItems = activeTab === "learned" ? learnedWords : memorizedWords;
  const emptyText =
    activeTab === "learned"
      ? "لا توجد كلمات متعلمة بعد"
      : "لا توجد كلمات معروفة بعد";

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>{catInfo?.ar || type}</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.bodyWrap}>
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === "learned" && { backgroundColor: colors.accent },
            ]}
            onPress={() => setActiveTab("learned")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="book"
              size={16}
              color={activeTab === "learned" ? colors.textOnAccent : colors.textSecondary}
            />
            <Text style={[styles.tabText, activeTab === "learned" && styles.tabTextActive]}>
              المتعلمة ({learnedWords.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === "memorized" && { backgroundColor: colors.success },
            ]}
            onPress={() => setActiveTab("memorized")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="ribbon"
              size={16}
              color={activeTab === "memorized" ? colors.textOnAccent : colors.textSecondary}
            />
            <Text style={[styles.tabText, activeTab === "memorized" && styles.tabTextActive]}>
              المعروفة ({memorizedWords.length})
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>جاري التحميل...</Text>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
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

      <View style={[styles.bannerContainer, { paddingBottom: insets.bottom }]}>
        <BannerAd
          unitId="ca-app-pub-2457056647075551/5727883678"
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        />
      </View>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 4 },
  headerTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: colors.accent,
    textAlign: "center",
  },
  headerSpacer: { width: 32 },
  tabBar: {
    flexDirection: "row",
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 10,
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
  tabTextActive: { color: colors.textOnAccent },
  bodyWrap: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { color: colors.accent, fontSize: 16 },
  scrollContent: { paddingHorizontal: 10, paddingBottom: 120 },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: "center",
    marginVertical: 40,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: CARD_GAP,
    marginTop: 12,
  },
  wordCard: {
    width: CARD_WIDTH,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  wordCardSpeaking: { borderColor: colors.accent },
  wordEn: {
    fontSize: 15,
    fontWeight: "bold",
    color: colors.textPrimary,
    textAlign: "center",
    marginBottom: 6,
  },
  wordAr: { fontSize: 13, color: colors.textSecondary, textAlign: "center" },
  speakingBadge: { position: "absolute", top: 8, right: 8 },
  bannerContainer: {
    alignItems: "center",
    backgroundColor: colors.background,
  },
});
