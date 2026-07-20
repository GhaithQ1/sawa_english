import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, router, useNavigation } from "expo-router";
import * as Speech from "expo-speech";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { useState, useEffect, useMemo, useCallback, memo, useRef } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Vibration } from "react-native";
import { getCategoryData } from "../data/levelData";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackEvent, trackScreen } from "../src/analytics";
import { LESSON_SIZE, getLessons, markLessonComplete } from "../src/data/lessonHelper";
import { XP_LEARN, XP_MEMORIZE } from "../data/levels";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";

const PASS_THRESHOLD = 0.6;

const QTYPE = {
  AR_TO_EN: 1,
  EN_TO_AR: 2,
  TRUE_FALSE: 3,
  LISTENING: 4,
  MATCHING: 5,
  WRITING: 6,
};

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
  const [typingValue, setTypingValue] = useState("");

  const navigation = useNavigation();
  const soundCorrect = useRef(null);
  const soundWrong = useRef(null);

  useEffect(() => {
    navigation.setOptions({ headerShown: false });
    trackScreen("lesson_quiz");
    loadQuiz();
    loadSounds();
    return () => {
      if (soundCorrect.current) soundCorrect.current.remove();
      if (soundWrong.current) soundWrong.current.remove();
    };
  }, []);

  const loadSounds = async () => {
    try {
      await setAudioModeAsync({ playsInSilentMode: true });
      const c = createAudioPlayer(require("../assets/sounds/current.mpeg"));
      c.volume = 0.03;
      soundCorrect.current = c;
      const w = createAudioPlayer(require("../assets/sounds/wrong.wav"));
      w.volume = 1;
      soundWrong.current = w;
    } catch {}
  };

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

    const allTypes = [QTYPE.AR_TO_EN, QTYPE.EN_TO_AR, QTYPE.TRUE_FALSE, QTYPE.LISTENING, QTYPE.MATCHING, QTYPE.WRITING];
    const selectedTypes = shuffle(allTypes).slice(0, lessonWords.length);
    const qs = lessonWords.map((w, idx) => generateQuestion(w, selectedTypes[idx], allWords));

    setQuestions(shuffle(qs));
    setLoading(false);
  };

  const generateQuestion = (w, qtype, allWords) => {
    const others = () => shuffle(allWords.filter((x) => x.id !== w.id));

    switch (qtype) {
      case QTYPE.AR_TO_EN: {
        const wrong = others().slice(0, 3);
        return {
          word: w.word, translation: w.translation, qtype,
          promptText: w.translation, promptLabel: "اختر الكلمة الإنجليزية:",
          options: shuffle([
            { text: w.word, correct: true },
            ...wrong.map(d => ({ text: d.word, correct: false })),
          ]),
        };
      }
      case QTYPE.EN_TO_AR: {
        const wrong = others().slice(0, 3);
        return {
          word: w.word, translation: w.translation, qtype,
          promptText: w.word, promptLabel: "اختر الترجمة العربية:",
          options: shuffle([
            { text: w.translation, correct: true },
            ...wrong.map(d => ({ text: d.translation, correct: false })),
          ]),
        };
      }
      case QTYPE.TRUE_FALSE: {
        const isCorrect = Math.random() > 0.5;
        const otherWords = allWords.filter(x => x.id !== w.id);
        const wrongTranslation = otherWords.length > 0 ? shuffle(otherWords)[0].translation : w.translation;
        return {
          word: w.word, translation: w.translation, qtype,
          promptText: w.word, promptLabel: "هل الترجمة صحيحة؟",
          showTranslation: isCorrect ? w.translation : wrongTranslation,
          options: [
            { text: "صح", correct: isCorrect },
            { text: "خطأ", correct: !isCorrect },
          ],
        };
      }
      case QTYPE.LISTENING: {
        const wrong = others().slice(0, 3);
        return {
          word: w.word, translation: w.translation, qtype,
          promptText: "اضغط لإعادة الاستماع", promptLabel: "استمع واختر الإجابة الصحيحة:",
          options: shuffle([
            { text: w.word, correct: true },
            ...wrong.map(d => ({ text: d.word, correct: false })),
          ]),
        };
      }
      case QTYPE.MATCHING: {
        const wrong = others().slice(0, 3);
        return {
          word: w.word, translation: w.translation, qtype,
          promptText: w.translation, promptLabel: "اختر الكلمة المناسبة:",
          options: shuffle([
            { text: w.word, correct: true },
            ...wrong.map(d => ({ text: d.word, correct: false })),
          ]),
        };
      }
      case QTYPE.WRITING: {
        return {
          word: w.word, translation: w.translation, qtype,
          promptText: w.translation, promptLabel: "اكتب الكلمة الإنجليزية:",
          options: [],
        };
      }
    }
  };

  const handleAnswer = useCallback((option) => {
    if (answered) return;
    setSelected(option.text);
    setAnswered(true);
    if (option.correct) {
      setScore((s) => s + 1);
      soundCorrect.current?.seekTo(0);
      soundCorrect.current?.play();
    } else {
      Vibration.vibrate(200);
      soundWrong.current?.seekTo(0);
      soundWrong.current?.play();
    }
  }, [answered]);

  const handleWritingSubmit = useCallback(() => {
    if (answered) return;
    const q = questions[currentQ];
    const correct = typingValue.trim().toLowerCase() === q.word.toLowerCase();
    setAnswered(true);
    setSelected(typingValue);
    if (correct) {
      setScore((s) => s + 1);
      soundCorrect.current?.seekTo(0);
      soundCorrect.current?.play();
    } else {
      Vibration.vibrate(200);
      soundWrong.current?.seekTo(0);
      soundWrong.current?.play();
    }
  }, [answered, typingValue, questions, currentQ]);

  useEffect(() => {
    const q = questions[currentQ];
    if (q && q.qtype === QTYPE.LISTENING) {
      Speech.speak(q.word, { language: "en-GB", rate: 0.75 });
    }
  }, [currentQ, questions]);

  const nextQuestion = useCallback(() => {
    if (currentQ < questions.length - 1) {
      setCurrentQ((q) => q + 1);
      setAnswered(false);
      setSelected(null);
      setTypingValue("");
    } else {
      const pct = score / questions.length;
      const passedQuiz = pct >= PASS_THRESHOLD;
      setPassed(passedQuiz);
      setFinished(true);

      markLessonComplete(level, type, lessonIndex, Math.round(pct * 100));
      trackEvent("lesson_quiz_completed", {
        level,
        category: type,
        lesson: lessonIndex,
        score,
        total: questions.length,
        passed: passedQuiz ? "yes" : "no",
      });
    }
  }, [currentQ, questions.length, score, level, type, lessonIndex]);

  const retry = () => {
    setCurrentQ(0);
    setScore(0);
    setAnswered(false);
    setSelected(null);
    setFinished(false);
    setPassed(false);
    setTypingValue("");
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

  const renderPrompt = () => {
    switch (q.qtype) {
      case QTYPE.TRUE_FALSE:
        return (
          <>
            <Text style={styles.promptLabel}>{q.promptLabel}</Text>
            <View style={styles.tfCard}>
              <Text style={styles.promptText}>{q.promptText}</Text>
              <View style={styles.tfDivider} />
              <Text style={styles.tfTranslation}>{q.showTranslation}</Text>
            </View>
          </>
        );
      case QTYPE.LISTENING:
        return (
          <>
            <Text style={styles.promptLabel}>{q.promptLabel}</Text>
            <TouchableOpacity
              style={styles.listenCard}
              onPress={() => {
                Speech.stop();
                Speech.speak(q.word, { language: "en-GB", rate: 0.75 });
              }}
            >
              <Ionicons name="volume-high" size={30} color={colors.accent} />
              <Text style={styles.listenText}>{q.promptText}</Text>
            </TouchableOpacity>
          </>
        );
      default:
        return (
          <>
            <Text style={styles.promptLabel}>{q.promptLabel}</Text>
            <Text style={styles.promptText}>{q.promptText}</Text>
          </>
        );
    }
  };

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

        {renderPrompt()}

        {q.qtype === QTYPE.WRITING ? (
          <View style={styles.writingArea}>
            <TextInput
              style={[styles.typingInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.textPrimary }]}
              value={typingValue}
              onChangeText={setTypingValue}
              placeholder="اكتب الكلمة..."
              placeholderTextColor={colors.textTertiary}
              autoCorrect={false}
              autoCapitalize="none"
              editable={!answered}
              onSubmitEditing={handleWritingSubmit}
            />
            {!answered && (
              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.accent }]} onPress={handleWritingSubmit}>
                <Text style={styles.submitBtnText}>تأكيد</Text>
              </TouchableOpacity>
            )}
            {answered && (
              <View style={[styles.feedbackCard, { backgroundColor: selected.trim().toLowerCase() === q.word.toLowerCase() ? "#1b5e20" : "#b71c1c" }]}>
                <Ionicons
                  name={selected.trim().toLowerCase() === q.word.toLowerCase() ? "checkmark-circle" : "close-circle"}
                  size={28}
                  color={selected.trim().toLowerCase() === q.word.toLowerCase() ? "#4CAF50" : "#F44336"}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: selected.trim().toLowerCase() === q.word.toLowerCase() ? "#ffffff" : "#ffffff", fontWeight: "bold", fontSize: 15 }}>
                    {selected.trim().toLowerCase() === q.word.toLowerCase() ? "إجابة صحيحة!" : "إجابة خاطئة"}
                  </Text>
                  {selected.trim().toLowerCase() !== q.word.toLowerCase() && (
                    <Text style={{ color: '#ffffff', fontSize: 13, marginTop: 2 }}>
                      الإجابة الصحيحة: {q.word}
                    </Text>
                  )}
                </View>
              </View>
            )}
          </View>
        ) : (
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
        )}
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
        </TouchableOpacity>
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
  container: { flex: 1, backgroundColor: colors.background, paddingBottom: 80 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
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
  questionArea: { flex: 1, paddingHorizontal: 10, paddingTop: 20 },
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
    marginBottom:20,
  },
  tfCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 32,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  tfDivider: {
    width: 40,
    height: 2,
    backgroundColor: colors.accent,
    marginVertical: 12,
  },
  tfTranslation: {
    fontSize: 22,
    fontWeight: "bold",
    color: colors.textPrimary,
  },
  listenCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 32,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  listenText: {
    fontSize: 14,
    color: colors.textTertiary,
    marginTop: 12,
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "center",
    
  },
  optionBtn: {
    width: "48%",
    aspectRatio: 1,
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardBackground,
    paddingVertical: 30,
  },
  optionCorrect: { backgroundColor: "#4CAF50", borderColor: "#4CAF50" },
  optionWrong: { backgroundColor: "#F44336", borderColor: "#F44336" },
  optionDisabled: { opacity: 0.5 },
  optionText: { fontSize: 16, color: colors.textPrimary, fontWeight: "600", textAlign: "center" },
  writingArea: {
    flex: 1,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  typingInput: {
    width: "100%",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    fontSize: 18,
    textAlign: "center",
    marginBottom: 16,
  },
  submitBtn: {
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 24,
    alignItems: "center",
  },
  submitBtnText: { fontSize: 16, fontWeight: "bold", color: "#202c39" },
  feedbackCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 14,
    gap: 10,
    width: "100%",
    marginTop: 16,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: "center",
    marginBottom:20
  },
  nextBtn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    paddingVertical: 14,
    paddingHorizontal: 60,
    borderRadius: 28,
    width: "80%",
  },
  nextBtnDisabled: { backgroundColor: colors.border },
  nextBtnText: { fontSize: 16, fontWeight: "bold", color: "#202c39" },
  resultContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 10,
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
