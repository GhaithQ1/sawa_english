import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useRef, useState, useMemo, memo } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { getLevelConfig, getCategoryData } from "../data/levelData";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackScreen } from "../src/analytics";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";
import { getWordsByCatKey } from "../src/spacedRepetition";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_GAP = 10;
const CARD_WIDTH = (SCREEN_WIDTH - 32 - CARD_GAP) / 2;

function AllWords() {
  const params = useLocalSearchParams();
  const type = params.type;
  const level = params.level;
  const insets = useSafeAreaInsets();
  const [allWords, setAllWords] = useState([]);
  const [filteredWords, setFilteredWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [speakingId, setSpeakingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const searchTimeout = useRef(null);

  const isLearned = type === "learned";
  const { colors } = useScreenTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  useEffect(() => {
    loadAllWords();
    trackScreen("all_words");
  }, []);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      if (!searchQuery.trim()) {
        setFilteredWords(allWords);
        return;
      }
      const q = searchQuery.toLowerCase().trim();
      setFilteredWords(
        allWords.filter(
          (item) =>
            item.word.toLowerCase().includes(q) ||
            item.translation.toLowerCase().includes(q),
        ),
      );
    }, 200);
  }, [searchQuery, allWords]);

  const loadAllWords = async () => {
    try {
      const config = getLevelConfig(level);
      const words = [];

      for (const cat of config.categories) {
        const srWords = await getWordsByCatKey(level, cat.key);
        const targetState = type === "learned" ? "learning" : "known";
        const catData = getCategoryData(level, cat.key);

        for (const sw of srWords) {
          const isMatch = type === "learned"
            ? (sw.state === "learning" || sw.state === "hard")
            : (sw.state === "known" || sw.state === "mastered");
          if (!isMatch) continue;
          const found = catData.find((d) => d.id === sw.wordId);
          if (found) {
            found._catKey = cat.key;
            words.push(found);
          }
        }
      }
      setAllWords(words);
      setFilteredWords(words);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const playAudio = (text, uniqId) => {
    if (speakingId === uniqId) {
      Speech.stop();
      setSpeakingId(null);
      return;
    }
    Speech.stop();
    setSpeakingId(uniqId);
    Speech.speak(text, {
      language: "en",
      onDone: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <View style={styles.headerSpacer} />
          <Text style={styles.headerTitle}>
            {isLearned ? "قسم الكلمات المتعلّمة" : "قسم الكلمات المعروفة"}
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-forward" size={24} color={colors.accent} />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>
          {isLearned ? "قسم الكلمات المتعلّمة" : "قسم الكلمات المعروفة"}
        </Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="ابحث عن كلمة..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {filteredWords.length === 0 ? (
          <Text style={styles.emptyText}>
            {searchQuery
              ? "لا توجد نتائج"
              : isLearned
                ? "لم تتعلم أي كلمة بعد"
                : "لا توجد كلمات معروفة بعد"}
          </Text>
        ) : (
          <View style={styles.grid}>
            {filteredWords.map((item) => {
              const wordUniqId = `${item.id}_${item._catKey}`;
              const isSpeaking = speakingId === wordUniqId;
              return (
                <TouchableOpacity
                  key={wordUniqId}
                  style={[
                    styles.wordCard,
                    isSpeaking && styles.wordCardSpeaking,
                  ]}
                  onPress={() => playAudio(item.word, wordUniqId)}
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
            })}
          </View>
        )}
      </ScrollView>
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
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      
    },
    searchContainer: {
      paddingHorizontal: 10,
      paddingVertical: 10,
      backgroundColor: colors.background,
    },
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 8,
      gap: 8,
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
    searchInput: {
      flex: 1,
      color: colors.textPrimary,
      fontSize: 15,
      textAlign: "right",
    },
    scrollContent: { paddingHorizontal: 10, paddingBottom: 120 },
    emptyText: {
      color: colors.textSecondary,
      fontSize: 14,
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
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      alignItems: "center",
      backgroundColor: colors.background,
    },
  });

export default memo(AllWords);
