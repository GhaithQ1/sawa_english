import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, router, useNavigation } from "expo-router";
import * as Speech from "expo-speech";
import { useState, useEffect, useMemo, useCallback, memo } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { getCategoryData } from "../data/levelData";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackEvent, trackScreen } from "../src/analytics";
import { LESSON_SIZE, getLessons, markLessonComplete } from "../src/data/lessonHelper";
import { XP_LEARN, XP_MEMORIZE } from "../data/levels";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";

const PASS_THRESHOLD = 0.6;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function LessonQuiz() {
  const { colors } = useScreenTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { type, title, level, lessonIndex: lessonIndexParam } = params;
  const lessonIndex = parseInt(lessonIndexParam || "0", 10);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [questions, setQuestions] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [selected, setSelected] = useState(null);
  const [finished, setFinished] = useState(false);
  const [passed, setPassed] = useState(false);
  const [loading, setLoading] = useState(true);

  const navigation = useNavigation();

  useEffect(() => {
    navigation.setOptions({ headerShown: false });
    trackScreen("lesson_quiz");
    loadQuiz();
  }, []);

  const loadQuiz = () => {
    const allWords = getCategoryData(level, type) || [];
    const lessons = getLessons(allWords);
    const lessonWords = lessons[lessonIndex] || [];
    if (lessonWords.length < 2) {
      setFinished(true);
      setPassed(true);
      setLoading(false);
      return;
    }

    const qs = lessonWords.map((w) => {
      const isEnToAr = Math.random() > 0.5;
      const distractors = shuffle(allWords.filter((x) => x.id !== w.id)).slice(0, 3);
      const options = shuffle([
        { text: isEnToAr ? w.translation : w.word, correct: true },
        ...distractors.map((d) => ({
          text: isEnToAr ? d.translation : d.word,
          correct: false,
        })),
      ]);
      return {
        word: w.word,
        translation: w.translation,
        prompt: isEnToAr ? w.word : w.translation,
        answer: isEnToAr ? w.translation : w.word,
        options,
        type: isEnToAr ? "EN_TO_AR" : "AR_TO_EN",
      };
    });

    setQuestions(shuffle(qs));
    setLoading(false);
  };

  const handleAnswer = useCallback((option) => {
    if (answered) return;
    setSelected(option.text);
    setAnswered(true);
    if (option.correct) {
      setScore((s) => s + 1);
    }
  }, [answered]);

  const nextQuestion = useCallback(() => {
    if (currentQ < questions.length - 1) {
      setCurrentQ((q) => q + 1);
      setAnswered(false);
      setSelected(null);
    } else {
      const finalScore = score + (answered && selected && questions[currentQ].options.find(o => o.text === selected)?.correct ? 0 : 0);
      const wasCorrect = questions[currentQ].options.find(o => o.text === selected)?.correct;
      const final = wasCorrect ? score : score;
      const pct = final / questions.length;
      const passedQuiz = pct >= PASS_THRESHOLD;
      setPassed(passedQuiz);
      setFinished(true);

      markLessonComplete(level, type, lessonIndex, Math.round(pct * 100));
      trackEvent("lesson_quiz_completed", {
        level,
        category: type,
        lesson: lessonIndex,
        score: final,
        total: questions.length,
        passed: passedQuiz ? "yes" : "no",
      });
    }
  }, [currentQ, questions.length, score, answered, selected, level, type, lessonIndex]);

  const retry = () => {
    setCurrentQ(0);
    setScore(0);
    setAnswered(false);
    setSelected(null);
    setFinished(false);
    setPassed(false);
    loadQuiz();
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.resultContainer}>
          <Ionicons
            name={passed ? "checkmark-circle" : "close-circle"}
            size={72}
            color={passed ? "#4CAF50" : "#F44336"}
          />
          <Text style={styles.resultTitle}>{passed ? "أحسنت! 🎉" : "حاول مرة أخرى"}</Text>
          <Text style={styles.resultScore}>
            {score} / {questions.length}
          </Text>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${pct}%`, backgroundColor: passed ? "#4CAF50" : "#F44336" }]} />
          </View>
          <Text style={styles.resultPct}>{pct}%</Text>
          {passed && lessonIndex === 0 && (
            <Text style={styles.resultInfo}>تم فتح الدرس التالي!</Text>
          )}

          <View style={styles.resultButtons}>
            {!passed && (
              <TouchableOpacity style={styles.retryBtn} onPress={retry} activeOpacity={0.8}>
                <Ionicons name="refresh-outline" size={18} color={colors.accent} />
                <Text style={[styles.retryBtnText, { color: colors.accent }]}>إعادة المحاولة</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.doneBtn, { backgroundColor: passed ? "#4CAF50" : colors.accent }]}
               onPress={() => router.dismissTo({ pathname: "/vocabulary_details", params: { type, title, level } })}
              activeOpacity={0.8}
            >
              <Text style={styles.doneBtnText}>{passed ? "متابعة" : "رجوع"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const q = questions[currentQ];
  if (!q) return null;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.progressBadge}>
          <Text style={styles.progressBadgeText}>{currentQ + 1}/{questions.length}</Text>
        </View>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>اختبار الدرس</Text>
          <Text style={styles.headerSub}>{title} — الدرس {lessonIndex + 1}</Text>
        </View>
        <TouchableOpacity onPress={() => router.replace({ pathname: "/vocabulary_details", params: { type, title, level } })} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.questionArea}>
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: `${((currentQ + 1) / questions.length) * 100}%` }]} />
        </View>

        <Text style={styles.promptLabel}>
          {q.type === "EN_TO_AR" ? "اختر الترجمة الصحيحة:" : "اختر الكلمة الإنجليزية:"}
        </Text>
        <Text style={styles.promptText}>{q.prompt}</Text>

        <View style={styles.optionsGrid}>
          {q.options.map((option, i) => {
            let btnStyle = styles.optionBtn;
            let textStyle = styles.optionText;
            if (answered) {
              if (option.correct) {
                btnStyle = [styles.optionBtn, styles.optionCorrect];
                textStyle = [styles.optionText, { color: colors.textOnAccent }];
              } else if (option.text === selected) {
                btnStyle = [styles.optionBtn, styles.optionWrong];
                textStyle = [styles.optionText, { color: colors.textOnAccent }];
              } else {
                btnStyle = [styles.optionBtn, styles.optionDisabled];
                textStyle = [styles.optionText, { color: colors.textTertiary }];
              }
            }
            return (
              <TouchableOpacity
                key={i}
                style={btnStyle}
                onPress={() => handleAnswer(option)}
                disabled={answered}
                activeOpacity={0.7}
              >
                <Text style={textStyle}>{option.text}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.nextBtn, !answered && styles.nextBtnDisabled]}
          onPress={nextQuestion}
          disabled={!answered}
          activeOpacity={0.8}
        >
          <Text style={[styles.nextBtnText, !answered && { color: colors.textTertiary }]}>
            {currentQ < questions.length - 1 ? "التالي" : "النتيجة"}
          </Text>
          <Ionicons
            name="chevron-back"
            size={20}
            color={!answered ? colors.textTertiary : "#202c39"}
          />
        </TouchableOpacity>
      </View>
      <View style={styles.bannerContainer}>
        <BannerAd
          unitId="ca-app-pub-2457056647075551/5727883678"
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        />
      </View>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, paddingBottom: 80 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: 4, marginLeft: 4 },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: { fontSize: 16, fontWeight: "bold", color: colors.accent },
  headerSub: { fontSize: 12, color: colors.textTertiary, marginTop: 2 },
  progressBadge: {
    backgroundColor: colors.accent + "20",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  progressBadgeText: { fontSize: 12, fontWeight: "bold", color: colors.accent },
  questionArea: { flex: 1, paddingHorizontal: 20, paddingTop: 20 },
  progressBarBg: {
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    marginBottom: 24,
    overflow: "hidden",
  },
  progressBarFill: { height: "100%", backgroundColor: colors.accent, borderRadius: 2 },
  promptLabel: { fontSize: 14, color: colors.textTertiary, textAlign: "center", marginBottom: 8 },
  promptText: {
    fontSize: 26,
    fontWeight: "bold",
    color: colors.textPrimary,
    textAlign: "center",
    marginBottom: 32,
  },
  optionsGrid: { gap: 12 },
  optionBtn: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardBackground,
    alignItems: "center",
  },
  optionCorrect: { backgroundColor: "#4CAF50", borderColor: "#4CAF50" },
  optionWrong: { backgroundColor: "#F44336", borderColor: "#F44336" },
  optionDisabled: { opacity: 0.5 },
  optionText: { fontSize: 17, color: colors.textPrimary, fontWeight: "500" },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: "flex-end",
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.accent,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 24,
  },
  nextBtnDisabled: { backgroundColor: colors.border },
  nextBtnText: { fontSize: 15, fontWeight: "bold", color: "#202c39" },
  resultContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  resultTitle: { fontSize: 24, fontWeight: "bold", color: colors.textPrimary, marginTop: 16, marginBottom: 8 },
  resultScore: { fontSize: 48, fontWeight: "bold", color: colors.accent, marginBottom: 16 },
  progressBarBg2: { height: 8, backgroundColor: colors.border, borderRadius: 4, width: "100%", marginBottom: 8, overflow: "hidden" },
  progressBarFill2: { height: "100%", borderRadius: 4 },
  resultPct: { fontSize: 18, color: colors.textTertiary, marginBottom: 8 },
  resultInfo: { fontSize: 14, color: "#4CAF50", marginTop: 4, marginBottom: 16 },
  resultButtons: { gap: 12, width: "100%", marginTop: 24 },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  retryBtnText: { fontSize: 15, fontWeight: "600" },
  doneBtn: {
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: "center",
  },
  doneBtnText: { fontSize: 16, fontWeight: "bold", color: "#202c39" },
  bannerContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    backgroundColor: colors.background,
  },
});

export default memo(LessonQuiz);
