import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

import { getCategoryData, getLevelConfig } from "../data/levelData";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackScreen } from "../src/analytics";
import { getDueWords, recordAnswer, getDueCount, getSRStats, getTodayReviewCount, getWordDetailedStats } from "../src/spacedRepetition";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";

const shuffleArray = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

function ReviewScreen() {
  const { colors } = useScreenTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [loading, setLoading] = useState(true);
  const [reviewItems, setReviewItems] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [total, setTotal] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [options, setOptions] = useState([]);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [isCorrect, setIsCorrect] = useState(null);
  const [typingValue, setTypingValue] = useState("");
  const [questionType, setQuestionType] = useState(0);
  const [finished, setFinished] = useState(false);
  const [currentLevel, setCurrentLevel] = useState("A1");
  const [srStats, setSrStats] = useState(null);
  const [todayCount, setTodayCount] = useState(0);
  const [wordStats, setWordStats] = useState([]);
  const soundCorrect = useRef(null);
  const soundWrong = useRef(null);

  const getWordData = useCallback((catKey, wordId, level) => {
    const catData = getCategoryData(level ?? currentLevel, catKey);
    return catData?.find((w) => w.id === wordId) || null;
  }, [currentLevel]);

  const loadSounds = async () => {
    try {
      await setAudioModeAsync({ playsInSilentMode: true });
      const c = createAudioPlayer(require("../assets/sounds/current.mpeg"));
      c.volume = 0.03;
      soundCorrect.current = c;
      const w = createAudioPlayer(require("../assets/sounds/wrong.wav"));
      w.volume = 1;
      soundWrong.current = w;
    } catch (e) {
      console.error("خطأ في تحميل الصوت:", e);
    }
  };

  const playCorrectSound = () => {
    try {
      const s = soundCorrect.current;
      if (s) { s.seekTo(0); s.play(); }
    } catch (e) { console.error("خطأ في تشغيل الصوت:", e); }
  };

  const playWrongSound = () => {
    try {
      const s = soundWrong.current;
      if (s) { s.seekTo(0); s.play(); }
    } catch (e) { console.error("خطأ في تشغيل الصوت:", e); }
  };

  useEffect(() => {
    trackScreen("review");
    loadReviewSession();
    loadSounds();
    return () => {
      if (soundCorrect.current) soundCorrect.current.remove();
      if (soundWrong.current) soundWrong.current.remove();
    };
  }, []);

  const loadReviewSession = async () => {
    try {
      const saved = await AsyncStorage.getItem("@selected_level");
      const level = saved || "A1";
      setCurrentLevel(level);

      const dueWords = await getDueWords(level);
      if (dueWords.length === 0) {
        setLoading(false);
        setFinished(true);
        return;
      }

      const items = [];
      for (const dw of dueWords) {
        const wordData = getWordData(dw.catKey, dw.wordId, level);
        if (wordData) {
          items.push({
            ...dw,
            word: wordData.word,
            translation: wordData.translation,
          });
        }
      }

      if (items.length === 0) {
        setLoading(false);
        setFinished(true);
        return;
      }

      setReviewItems(items);
      setTotal(items.length);
      setLoading(false);
      prepareQuestion(items, 0, level);
    } catch (error) {
      console.error("خطأ في تحميل المراجعة:", error);
      setLoading(false);
      setFinished(true);
    }
  };

  const prepareQuestion = (items, index, level) => {
    if (index >= items.length) {
      setFinished(true);
      return;
    }

    const qType = index % 2;
    setQuestionType(qType);
    setAnswered(false);
    setSelectedAnswer(null);
    setIsCorrect(null);
    setTypingValue("");
    setCorrectAnswer(items[index].translation);

    if (qType === 0) {
      const allWords = items.map((i) => i.translation);
      const allCatItems = [];
      const config = getLevelConfig(level ?? currentLevel);
      for (const cat of config.categories) {
        const catData = getCategoryData(level ?? currentLevel, cat.key);
        if (catData) allCatItems.push(...catData);
      }
      const extraTranslations = shuffleArray(allCatItems)
        .filter((w) => w.translation !== items[index].translation)
        .slice(0, 3)
        .map((w) => w.translation);
      const opts = shuffleArray([items[index].translation, ...extraTranslations]);
      setOptions(opts);
    }
  };

  const handleMCQAnswer = (answer) => {
    setAnswered(true);
    setSelectedAnswer(answer);
    const correct = answer === reviewItems[currentIndex].translation;
    setIsCorrect(correct);
    if (correct) { setScore((s) => s + 1); playCorrectSound(); }
    else playWrongSound();
    recordAnswer(currentLevel, reviewItems[currentIndex].catKey, reviewItems[currentIndex].wordId, correct);
  };

  const handleTypingSubmit = () => {
    setAnswered(true);
    const item = reviewItems[currentIndex];
    let correct = false;
    if (questionType === 1) {
      correct = typingValue.trim().toLowerCase() === item.word.toLowerCase();
    } else {
      correct = typingValue.trim() === item.translation;
    }
    setIsCorrect(correct);
    if (correct) { setScore((s) => s + 1); playCorrectSound(); }
    else playWrongSound();
    setCorrectAnswer(questionType === 1 ? item.word : item.translation);
    recordAnswer(currentLevel, item.catKey, item.wordId, correct);
  };

  useEffect(() => {
    if (!finished) return;
    (async () => {
      const stats = await getSRStats(currentLevel);
      setSrStats(stats);
      const tCount = await getTodayReviewCount(currentLevel);
      setTodayCount(tCount);
      const keys = reviewItems.map((item) => `w_${item.catKey}_${item.wordId}`);
      const wStats = await getWordDetailedStats(currentLevel, keys);
      setWordStats(wStats);
    })();
  }, [finished]);

  const goNext = () => {
    const next = currentIndex + 1;
    if (next >= reviewItems.length) {
      setFinished(true);
    } else {
      setCurrentIndex(next);
      prepareQuestion(reviewItems, next);
    }
  };

  const finishReview = () => {
    router.back();
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={[styles.loadingText, { color: colors.accent }]}>جاري تحميل المراجعة...</Text>
      </View>
    );
  }

  if (finished) {
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={[styles.headerBar, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
          <View style={{ width: 32 }} />
          <Text style={[styles.headerTitle, { color: colors.accent }]}>نتيجة المراجعة</Text>
          <TouchableOpacity onPress={finishReview} style={styles.backBtn}>
            <Ionicons name="arrow-forward" size={24} color={colors.accent} />
          </TouchableOpacity>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          <View style={styles.center}>
            <Ionicons name={pct >= 80 ? "trophy" : pct >= 50 ? "happy-outline" : "sad-outline"} size={64} color={colors.accent} />
            <Text style={[styles.resultScore, { color: colors.textPrimary }]}>{score}/{total}</Text>
            <Text style={[styles.resultPct, { color: colors.textSecondary }]}>{pct}%</Text>
            <Text style={[styles.resultMsg, { color: colors.textTertiary }]}>
              {pct >= 80 ? "أحسنت! استمر في المراجعة" : pct >= 50 ? "عمل جيد، حاول تحسين النتيجة" : "استمر في الممارسة"}
            </Text>
            {reviewItems.length === 0 && (
              <Text style={[styles.noReviews, { color: colors.textTertiary }]}>لا توجد كلمات للمراجعة حالياً</Text>
            )}
          </View>

          {srStats && srStats.total > 0 && (
            <>
              <View style={[styles.sectionDivider, { borderBottomColor: colors.border }]} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>إحصائيات المراجعة</Text>

              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <View style={[styles.statDot, { backgroundColor: colors.success }]} />
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>متقن</Text>
                  <Text style={[styles.statCount, { color: colors.success }]}>{srStats.mastered}</Text>
                </View>
                <View style={styles.statCard}>
                  <View style={[styles.statDot, { backgroundColor: colors.blue }]} />
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>قيد التعلم</Text>
                  <Text style={[styles.statCount, { color: colors.blue }]}>{srStats.learning}</Text>
                </View>
                <View style={styles.statCard}>
                  <View style={[styles.statDot, { backgroundColor: colors.error }]} />
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>صعب</Text>
                  <Text style={[styles.statCount, { color: colors.error }]}>{srStats.hard}</Text>
                </View>
              </View>

              <View style={[styles.stackedBar, { backgroundColor: colors.progressTrack }]}>
                {srStats.mastered > 0 && (
                  <View style={{ flex: srStats.mastered, backgroundColor: colors.success, height: 12 }} />
                )}
                {srStats.learning > 0 && (
                  <View style={{ flex: srStats.learning, backgroundColor: colors.blue, height: 12 }} />
                )}
                {srStats.known > 0 && (
                  <View style={{ flex: srStats.known, backgroundColor: colors.accent, height: 12 }} />
                )}
                {srStats.hard > 0 && (
                  <View style={{ flex: srStats.hard, backgroundColor: colors.error, height: 12 }} />
                )}
              </View>

              <View style={styles.todayReviewRow}>
                <Ionicons name="calendar-outline" size={18} color={colors.accent} />
                <Text style={[styles.todayReviewText, { color: colors.textSecondary }]}>
                  تمت مراجعة <Text style={{ color: colors.accent, fontWeight: "bold" }}>{todayCount}</Text> كلمة اليوم
                </Text>
              </View>
            </>
          )}

          {wordStats.length > 0 && (
            <>
              <View style={[styles.sectionDivider, { borderBottomColor: colors.border }]} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>تفاصيل الكلمات</Text>

              {reviewItems.map((item, idx) => {
                const ws = wordStats[idx];
                if (!ws) return null;
                const totalAttempts = ws.correctCount + ws.incorrectCount;
                const stateColor = ws.state === "mastered" ? colors.success : ws.state === "learning" ? colors.blue : ws.state === "hard" ? colors.error : colors.textMuted;
                const stateLabel = ws.state === "mastered" ? "متقن" : ws.state === "learning" ? "يتعلم" : ws.state === "hard" ? "صعب" : ws.state;
                return (
                  <View key={idx} style={[styles.wordStatRow, { borderBottomColor: colors.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.wordStatWord, { color: colors.textPrimary }]}>{item.word}</Text>
                      <Text style={[styles.wordStatTranslation, { color: colors.textTertiary }]}>{item.translation}</Text>
                    </View>
                    <View style={styles.wordStatAttempts}>
                      <Text style={[styles.wordStatCorrect, { color: colors.success }]}>✓{ws.correctCount}</Text>
                      <Text style={[styles.wordStatIncorrect, { color: colors.error }]}>✗{ws.incorrectCount}</Text>
                    </View>
                    {totalAttempts > 0 && (
                      <Text style={[styles.wordStatPct, { color: colors.textMuted }]}>
                        {Math.round((ws.correctCount / totalAttempts) * 100)}%
                      </Text>
                    )}
                    <View style={[styles.wordStateBadge, { backgroundColor: stateColor + "22" }]}>
                      <Text style={[styles.wordStateBadgeText, { color: stateColor }]}>{stateLabel}</Text>
                    </View>
                  </View>
                );
              })}
            </>
          )}

          <View style={{ alignItems: 'center' }}>
            <TouchableOpacity style={[styles.finishBtn, { backgroundColor: colors.accent }]} onPress={finishReview}>
              <Text style={[styles.finishBtnText, { color: colors.textOnAccent }]}>إنهاء</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  const item = reviewItems[currentIndex];
  if (!item) return null;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={[styles.headerBar, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <View style={{ width: 32 }} />
        <Text style={[styles.headerTitle, { color: colors.accent }]}>مراجعة الكلمات</Text>
        <TouchableOpacity onPress={finishReview} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.progressContainer}>
        <Text style={[styles.progressText, { color: colors.textSecondary }]}>
          {currentIndex + 1} / {total}
        </Text>
        <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
          <View style={[styles.progressFill, { width: `${((currentIndex + (answered ? 1 : 0)) / total) * 100}%`, backgroundColor: colors.accent }]} />
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
        {questionType === 0 && (
          <View style={styles.questionCard}>
            <Text style={[styles.qLabel, { color: colors.textTertiary }]}>اختر المعنى الصحيح</Text>
            <Text style={[styles.qWord, { color: colors.textPrimary }]}>{item.word}</Text>
            <View style={styles.optionsContainer}>
              {[options.slice(0, 2), options.slice(2, 4)].map((row, ri) => (
                <View key={ri} style={{ flexDirection: "row", gap: 10 }}>
                  {row.map((opt, oi) => {
                    const isSelected = selectedAnswer === opt;
                    let btnStyle = {};
                    if (answered) {
                      if (opt === item.translation) btnStyle = { backgroundColor: colors.successBg, borderColor: colors.success };
                      else if (isSelected) btnStyle = { backgroundColor: colors.errorBg, borderColor: colors.error };
                    }
                    return (
                      <TouchableOpacity
                        key={oi}
                        style={[styles.optionBtn, { backgroundColor: colors.card, borderColor: colors.border }, btnStyle]}
                        onPress={() => !answered && handleMCQAnswer(opt)}
                        disabled={answered}
                      >
                        <Text style={[styles.optionText, { color: colors.textPrimary }]}>{opt}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        )}

        {questionType === 1 && (
          <View style={styles.questionCard}>
            <Text style={[styles.qLabel, { color: colors.textTertiary }]}>اكتب الكلمة الإنجليزية</Text>
            <Text style={[styles.qWord, { color: colors.textPrimary }]}>{item.translation}</Text>
            <TextInput
              style={[styles.typingInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.textPrimary }]}
              value={typingValue}
              onChangeText={setTypingValue}
              placeholder="اكتب الكلمة..."
              placeholderTextColor={colors.textTertiary}
              autoCorrect={false}
              autoCapitalize="none"
              editable={!answered}
              onSubmitEditing={handleTypingSubmit}
            />
            {!answered && (
              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.accent }]} onPress={handleTypingSubmit}>
                <Text style={[styles.submitBtnText, { color: colors.textOnAccent }]}>تأكيد</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {answered && (
          <View style={[styles.feedbackCard, { backgroundColor: isCorrect ? colors.successBg : colors.errorBg, borderColor: isCorrect ? colors.success : colors.error }]}>
            <Ionicons name={isCorrect ? "checkmark-circle" : "close-circle"} size={28} color={isCorrect ? colors.success : colors.error} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.feedbackTitle, { color: isCorrect ? colors.success : colors.error }]}>
                {isCorrect ? "إجابة صحيحة!" : "إجابة خاطئة"}
              </Text>
              {!isCorrect && (
                <Text style={[styles.feedbackAnswer, { color: colors.textSecondary }]}>
                  الإجابة الصحيحة: {correctAnswer}
                </Text>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {answered && (
        <View style={[styles.bottomBar, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
          <Text style={[styles.bottomScore, { color: colors.textSecondary }]}>النتيجة: {score}/{currentIndex + 1}</Text>
          <TouchableOpacity style={[styles.nextBtn, { backgroundColor: colors.accent }]} onPress={goNext}>
            <Text style={[styles.nextBtnText, { color: colors.textOnAccent }]}>
              {currentIndex + 1 >= total ? "عرض النتيجة" : "التالي"}
            </Text>
            <Ionicons name="arrow-forward" size={18} color={colors.textOnAccent} />
          </TouchableOpacity>
        </View>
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
    center: { justifyContent: "center", alignItems: "center" },
    loadingText: { fontSize: 16, marginTop: 10 },
    headerBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 10,
      borderBottomWidth: 1,
      paddingVertical: 10,
    },
    backBtn: { padding: 4 },
    headerTitle: { fontSize: 16, fontWeight: "bold" },
    progressContainer: { paddingHorizontal: 10, paddingVertical: 10 },
    progressText: { fontSize: 14, textAlign: "center", marginBottom: 6 },
    progressBar: { height: 6, borderRadius: 3, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 3 },
    scrollContent: { padding: 10, },
    questionCard: { borderRadius: 16, paddingVertical: 20, gap: 16 },
    qLabel: { fontSize: 13, textAlign: "center" },
    qWord: { fontSize: 24, fontWeight: "bold", textAlign: "center" },
    optionsContainer: { gap: 10 },
    optionBtn: {
      flex: 1,
      paddingVertical:30,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 12,
      borderWidth: 1,
    },
    optionText: { fontSize: 16, textAlign: "center" },
    typingInput: { borderRadius: 12, padding: 14, borderWidth: 1, fontSize: 16, textAlign: "right" },
    submitBtn: { borderRadius: 12, padding: 14, alignItems: "center", marginTop: 8 },
    submitBtnText: { fontSize: 16, fontWeight: "bold" },
    feedbackCard: {
      flexDirection: "row",
      // alignItems: "center",
      gap: 12,
      borderRadius: 12,
      padding: 14,
      borderWidth: 1,
      marginTop: 16,
    },
    feedbackTitle: { fontSize: 16, fontWeight: "bold" },
    feedbackAnswer: { fontSize: 14, marginTop: 4 },
    bottomBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderTopWidth: 1,
    },
    bottomScore: { fontSize: 14 },
    nextBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 20 },
    nextBtnText: { fontSize: 14, fontWeight: "bold" },
    resultScore: { fontSize: 48, fontWeight: "bold", marginTop: 16 },
    resultPct: { fontSize: 20, marginTop: 4 },
    resultMsg: { fontSize: 14, marginTop: 8, textAlign: "center" },
    noReviews: { fontSize: 14, marginVertical: 20 },
    finishBtn: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 40, marginTop: 20, alignItems: 'center' },
  finishBtnText: { fontSize: 16, fontWeight: "bold" },
  sectionDivider: { borderBottomWidth: 1, marginVertical: 16 },
  sectionTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 12, textAlign: "center" },
  statsRow: { flexDirection: "row", justifyContent: "center", gap: 16, marginVertical: 8 },
  statCard: { alignItems: "center", flex: 1, borderRadius: 12, padding: 12 },
  statDot: { width: 12, height: 12, borderRadius: 6, marginBottom: 6 },
  statLabel: { fontSize: 12, marginBottom: 4 },
  statCount: { fontSize: 22, fontWeight: "bold" },
  stackedBar: { flexDirection: "row", borderRadius: 6, overflow: "hidden", height: 12, marginVertical: 8, marginHorizontal: 4 },
  todayReviewRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 8 },
  todayReviewText: { fontSize: 14 },
  wordStatRow: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 10, paddingHorizontal: 4,
    borderBottomWidth: 1, gap: 8,
  },
  wordStatWord: { fontSize: 15, fontWeight: "bold" },
  wordStatTranslation: { fontSize: 12, marginTop: 2 },
  wordStatAttempts: { flexDirection: "row", gap: 6, alignItems: "center" },
  wordStatCorrect: { fontSize: 13, fontWeight: "bold" },
  wordStatIncorrect: { fontSize: 13, fontWeight: "bold" },
  wordStatPct: { fontSize: 12, minWidth: 32, textAlign: "right" },
  wordStateBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  wordStateBadgeText: { fontSize: 11, fontWeight: "bold" },
  bannerContainer: {
    alignItems: "center",
    backgroundColor: colors.background,
  },
});

export default ReviewScreen;
