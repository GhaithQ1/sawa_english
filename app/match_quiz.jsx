import { useState, useEffect, useRef, useMemo, memo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { getCategoryData } from "../data/levelData";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackEvent, trackScreen } from "../src/analytics";

function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const MAX_XP_TOTAL = 50;
const XP_PER_WORD = 5;
const PENALTY_PER_MISTAKE = 5;

function MatchQuiz() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { colors } = useScreenTheme();
  const categoryKey = params.type;
  const categoryName = params.catName || "";

  const [loading, setLoading] = useState(true);
  const [words, setWords] = useState([]);
  const [shuffledTranslations, setShuffledTranslations] = useState([]);
  const [selectedEn, setSelectedEn] = useState(null);
  const [matchedIds, setMatchedIds] = useState(new Set());
  const [wrongId, setWrongId] = useState(null);
  const [wrongAttempts, setWrongAttempts] = useState({});
  const [finished, setFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const [correctFirstTry, setCorrectFirstTry] = useState(0);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [currentLevel, setCurrentLevel] = useState("A1");
  const soundCorrect = useRef(null);
  const soundWrong = useRef(null);

  const styles = useMemo(() => createStyles(colors), [colors]);

  useEffect(() => {
    trackScreen("match_quiz");
    const init = async () => {
      const saved = await AsyncStorage.getItem("@selected_level");
      const level = saved || "A1";
      setCurrentLevel(level);
      trackEvent("match_quiz_started", { level, category: categoryKey });
      await loadWords(level);
    };
    const loadS = async () => {
      try {
        await setAudioModeAsync({ playsInSilentMode: true });
        const c = createAudioPlayer(require("../assets/sounds/correct.wav"));
        c.volume = 0.25;
        soundCorrect.current = c;
        const w = createAudioPlayer(require("../assets/sounds/wrong.wav"));
        w.volume = 1;
        soundWrong.current = w;
      } catch (e) {
        console.error("خطأ في تحميل أصوات التوصيل:", e);
      }
    };
    init();
    loadS();
    return () => {
      if (soundCorrect.current) soundCorrect.current.remove();
      if (soundWrong.current) soundWrong.current.remove();
    };
  }, []);

  const playSound = async (type) => {
    try {
      const s = type === "correct" ? soundCorrect.current : soundWrong.current;
      if (s) {
        s.seekTo(0);
        s.play();
      }
    } catch (e) {
      console.error("خطأ في تشغيل صوت التوصيل:", e);
    }
  };

  useEffect(() => {
    loadWords(currentLevel);
  }, [categoryKey, currentLevel]);

  const loadWords = async (level) => {
    try {
      const orderKey = `@${level}_learning_order`;
      const orderRaw = await AsyncStorage.getItem(orderKey);
      const order = orderRaw ? JSON.parse(orderRaw) : [];
      const catWords = order.filter((e) => e.type === categoryKey);
      const lastSix = catWords.slice(-6);

      if (lastSix.length === 0) {
        setWords([]);
        setLoading(false);
        return;
      }

      const data = getCategoryData(level, categoryKey) || [];
      const resolved = [];
      const seen = new Set();

      for (const entry of lastSix) {
        const item = data.find((d) => d.id === entry.id);
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          resolved.push(item);
        }
      }

      setWords(
        resolved.map((w) => ({ id: w.id, en: w.word, ar: w.translation })),
      );
      setShuffledTranslations(
        shuffleArray(resolved.map((w) => ({ id: w.id, ar: w.translation }))),
      );
      setLoading(false);
    } catch {
      setLoading(false);
    }
  };

  const addXp = async (amount) => {
    try {
      const existing = await AsyncStorage.getItem("@user_xp");
      const current = existing ? parseInt(existing, 10) : 0;
      await AsyncStorage.setItem("@user_xp", String(current + amount));
    } catch {}
  };

  const calcXp = (attempts, wordsArr) => {
    let total = 0,
      firstTry = 0,
      mistakes = 0;
    for (const w of wordsArr) {
      const a = attempts[w.id] || 0;
      total += Math.max(0, XP_PER_WORD - a * PENALTY_PER_MISTAKE);
      if (a === 0) firstTry++;
      mistakes += a;
    }
    const maxPossible = Math.min(wordsArr.length * XP_PER_WORD, MAX_XP_TOTAL);
    return { earned: Math.min(total, maxPossible), firstTry, mistakes };
  };

  const handleSelectEn = (id) => {
    if (matchedIds.has(id) || finished) return;
    setSelectedEn(id);
  };

  const handleSelectAr = (id) => {
    if (selectedEn === null || matchedIds.has(id) || finished) return;

    if (id === selectedEn) {
      const newSet = new Set(matchedIds);
      newSet.add(id);
      setMatchedIds(newSet);
      setSelectedEn(null);

      if (newSet.size === words.length) {
        const currentWrongAttempts = { ...wrongAttempts };
        if (!(id in currentWrongAttempts)) currentWrongAttempts[id] = 0;
        const result = calcXp(currentWrongAttempts, words);
        setCorrectFirstTry(result.firstTry);
        setTotalMistakes(result.mistakes);
        setEarnedXp(result.earned);
        setFinished(true);
        trackEvent("match_quiz_completed", { level: currentLevel, category: categoryKey, correctFirstTry: result.firstTry, mistakes: result.mistakes });
        awardMatchXp(result.earned, result.firstTry, result.mistakes);
      }
    } else {
      playSound("wrong");
      setWrongId(id);
      setTimeout(() => setWrongId(null), 400);
      setWrongAttempts((prev) => ({
        ...prev,
        [selectedEn]: (prev[selectedEn] || 0) + 1,
      }));
    }
  };

  const awardMatchXp = async (earned, firstTry, mistakes) => {
    try {
      const historyKey = `@${currentLevel}_quiz_history`;
      const raw = await AsyncStorage.getItem(historyKey);
      const history = raw ? JSON.parse(raw) : [];
      const prevMax = history
        .filter((e) => e.type === "category" && e.categoryKey === categoryKey)
        .reduce((max, e) => Math.max(max, e.xpEarned), 0);
      const toAward = Math.max(0, earned - prevMax);
      if (toAward > 0) await addXp(toAward);
    } catch (e) {
      console.error("خطأ في حفظ XP اختبار التوصيل:", e);
    }
    await saveQuizHistory(earned, firstTry, mistakes);
    await removePendingQuiz();
  };

  const removePendingQuiz = async () => {
    try {
      const pendingKey = `@${currentLevel}_pending_quizzes`;
      const raw = await AsyncStorage.getItem(pendingKey);
      if (!raw) return;
      const pending = JSON.parse(raw);
      let idx = -1;
      for (let i = pending.length - 1; i >= 0; i--) {
        if (
          pending[i].type === "category" &&
          pending[i].categoryKey === categoryKey
        ) {
          idx = i;
          break;
        }
      }
      if (idx !== -1) {
        pending.splice(idx, 1);
        await AsyncStorage.setItem(pendingKey, JSON.stringify(pending));
      }
    } catch {}
  };

  const saveQuizHistory = async (xpEarned, firstTry, mistakes) => {
    try {
      const entry = {
        type: "category",
        categoryName,
        categoryKey,
        date: new Date().toISOString().split("T")[0],
        score: firstTry,
        total: words.length,
        correctFirstTry: firstTry,
        mistakes,
        xpEarned,
        maxXp: Math.min(words.length * XP_PER_WORD, MAX_XP_TOTAL),
      };
      const historyKey = `@${currentLevel}_quiz_history`;
      const raw = await AsyncStorage.getItem(historyKey);
      const history = raw ? JSON.parse(raw) : [];
      let idx = -1;
      for (let i = history.length - 1; i >= 0; i--) {
        if (
          history[i].type === "category" &&
          history[i].categoryKey === categoryKey
        ) {
          idx = i;
          break;
        }
      }
      if (idx !== -1 && history[idx].xpEarned >= xpEarned) return;
      if (idx !== -1)
        history[idx] = { ...history[idx], ...entry, score: firstTry, xpEarned };
      else history.push(entry);
      await AsyncStorage.setItem(historyKey, JSON.stringify(history));
    } catch {}
  };

  const maxPossible = Math.min(words.length * XP_PER_WORD, MAX_XP_TOTAL);

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (words.length === 0) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center", padding: 30 },
        ]}
      >
        <Ionicons name="sad-outline" size={60} color={colors.textSecondary} />
        <Text
          style={{
            color: colors.accent,
            fontSize: 18,
            marginTop: 16,
            textAlign: "center",
          }}
        >
          لا توجد كلمات متعلمة في هذا التصنيف
        </Text>
        <TouchableOpacity
          style={{
            marginTop: 20,
            backgroundColor: colors.accent,
            borderRadius: 12,
            paddingVertical: 14,
            paddingHorizontal: 30,
          }}
          onPress={() => router.back()}
        >
          <Text
            style={{
              color: colors.textOnAccent,
              fontWeight: "bold",
              fontSize: 16,
            }}
          >
            رجوع
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (finished) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center", padding: 30 },
        ]}
      >
        <View style={styles.finishIcon}>
          <Ionicons name="checkmark-circle" size={60} color={colors.success} />
        </View>
        <Text style={styles.finishTitle}>أحسنت!</Text>
        <View style={styles.resultCard}>
          <View style={styles.resultRow}>
            <View style={styles.resultItem}>
              <Ionicons
                name="checkmark-done"
                size={22}
                color={colors.success}
              />
              <Text style={styles.resultNum}>
                {correctFirstTry}/{words.length}
              </Text>
              <Text style={styles.resultLabel}>من أول مرة</Text>
            </View>
            <View style={styles.resultDivider} />
            <View style={styles.resultItem}>
              <Ionicons name="close" size={22} color={colors.errorLight} />
              <Text style={[styles.resultNum, { color: colors.errorLight }]}>
                {totalMistakes}
              </Text>
              <Text style={styles.resultLabel}>خطأ</Text>
            </View>
          </View>
        </View>
        <Text style={styles.finishXp}>
          {earnedXp} / {maxPossible} XP
        </Text>
        <View style={styles.finishButtons}>
          <TouchableOpacity
            style={styles.finishPrimary}
            onPress={() => router.back()}
          >
            <Text style={styles.finishPrimaryText}>متابعة</Text>
          </TouchableOpacity>
          {totalMistakes > 0 && (
            <TouchableOpacity
              style={styles.finishSecondary}
              onPress={() => {
                setFinished(false);
                setMatchedIds(new Set());
                setSelectedEn(null);
                setWrongAttempts({});
                setTotalMistakes(0);
                setCorrectFirstTry(0);
                setEarnedXp(0);
              }}
            >
              <Text style={styles.finishSecondaryText}>إعادة الاختبار</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>اختبار التوصيل</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.scoreRow}>
        <Ionicons name="checkmark-circle" size={16} color={colors.success} />
        <Text style={styles.scoreText}>
          {matchedIds.size}/{words.length}
        </Text>
      </View>

      <View style={styles.instructionRow}>
        <Ionicons
          name="hand-left-outline"
          size={14}
          color={colors.textSecondary}
        />
        <Text style={styles.instructionText}>
          اختر كلمة من اليسار ثم طابقها باليمين
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.matchContainer}>
        <View style={styles.columns}>
          <View style={styles.column}>
            <Text style={styles.columnTitle}>English</Text>
            {words.map((w) => (
              <TouchableOpacity
                key={`en-${w.id}`}
                style={[
                  styles.wordCard,
                  selectedEn === w.id && styles.wordCardSelected,
                  matchedIds.has(w.id) && styles.wordCardMatched,
                ]}
                onPress={() => handleSelectEn(w.id)}
                activeOpacity={0.7}
                disabled={matchedIds.has(w.id)}
              >
                {matchedIds.has(w.id) ? (
                  <Ionicons name="checkmark" size={18} color={colors.success} />
                ) : (
                  <Text style={styles.wordText}>{w.en}</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.divider} />

          <View style={styles.column}>
            <Text style={styles.columnTitle}>العربية</Text>
            {shuffledTranslations.map((t) => (
              <TouchableOpacity
                key={`ar-${t.id}`}
                style={[
                  styles.wordCard,
                  wrongId === t.id && styles.wordCardWrong,
                  matchedIds.has(t.id) && styles.wordCardMatched,
                ]}
                onPress={() => handleSelectAr(t.id)}
                activeOpacity={0.7}
                disabled={matchedIds.has(t.id)}
              >
                {matchedIds.has(t.id) ? (
                  <Ionicons name="checkmark" size={18} color={colors.success} />
                ) : (
                  <Text style={styles.wordText}>{t.ar}</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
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
      justifyContent: "space-between",
      paddingHorizontal: 10,
      paddingVertical: 10,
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
    scoreRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 10,
    },
    scoreText: { fontSize: 18, fontWeight: "bold", color: colors.textPrimary },
    instructionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingBottom: 10,
    },
    instructionText: { fontSize: 11, color: colors.textSecondary },
    matchContainer: { paddingHorizontal: 12, paddingBottom: 30 },
    columns: { flexDirection: "row", gap: 8 },
    column: { flex: 1, gap: 8 },
    columnTitle: {
      fontSize: 12,
      fontWeight: "bold",
      color: colors.accent,
      textAlign: "center",
      marginBottom: 4,
    },
    divider: { width: 1, backgroundColor: colors.card },
    wordCard: {
      backgroundColor: colors.card,
      borderRadius: 10,
      paddingVertical: 12,
      paddingHorizontal: 10,
      alignItems: "center",
      justifyContent: "center",
      height: 56,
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
    wordCardSelected: {
      borderColor: colors.accent,
      backgroundColor: colors.border,
    },
    wordCardMatched: {
      borderColor: colors.success,
      backgroundColor: colors.successBg,
    },
    wordCardWrong: {
      borderColor: colors.error,
      backgroundColor: colors.errorBg,
    },
    wordText: {
      fontSize: 13,
      color: colors.textPrimary,
      fontWeight: "500",
      textAlign: "center",
    },
    finishIcon: { marginBottom: 20 },
    finishTitle: {
      fontSize: 28,
      fontWeight: "bold",
      color: colors.textPrimary,
      marginBottom: 20,
    },
    resultCard: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 20,
      width: "100%",
      maxWidth: 320,
      marginBottom: 24,
    },
    resultRow: { flexDirection: "row", alignItems: "center" },
    resultItem: { flex: 1, alignItems: "center", gap: 4 },
    resultDivider: { width: 1, height: 50, backgroundColor: colors.border },
    resultNum: { fontSize: 24, fontWeight: "bold", color: colors.success },
    resultLabel: { fontSize: 12, color: colors.textSecondary },
    finishXp: {
      fontSize: 28,
      fontWeight: "bold",
      color: colors.warning,
      marginBottom: 30,
    },
    finishButtons: { width: "100%", maxWidth: 280, gap: 12 },
    finishPrimary: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: "center",
    },
    finishPrimaryText: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.textOnAccent,
    },
    finishSecondary: {
      backgroundColor: colors.card,
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: "center",
      borderWidth: 1.5,
      borderColor: colors.accent,
    },
    finishSecondaryText: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.accent,
    },
  });

export default memo(MatchQuiz);
