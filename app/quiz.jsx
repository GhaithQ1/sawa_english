import { useState, useEffect, useRef, useMemo, memo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";

import { getLevelConfig, getCategoryData } from "../data/levelData";
import { XP_QUIZ_CORRECT, XP_QUIZ_COMPLETE } from "../data/levels";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackEvent, trackScreen } from "../src/analytics";
import { getQuizWords } from "../src/spacedRepetition";

const QTYPE = {
  AR_TO_EN: 1,
  EN_TO_AR: 2,
  TRUE_FALSE: 3,
  LISTENING: 4,
  MATCHING: 5,
};

const shuffleArray = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

function QuizScreen() {
  const insets = useSafeAreaInsets();
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [options, setOptions] = useState([]);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [questionType, setQuestionType] = useState(QTYPE.AR_TO_EN);
  const [wrongPairArabic, setWrongPairArabic] = useState("");
  const [currentLevel, setCurrentLevel] = useState("A1");
  const soundCorrect = useRef(null);
  const soundWrong = useRef(null);
  const { colors } = useScreenTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  useEffect(() => {
    initQuiz();
    trackScreen("quiz");
    return () => {
      Speech.stop();
      unloadSounds();
    };
  }, []);

  const initQuiz = async () => {
    const saved = await AsyncStorage.getItem("@selected_level");
    const level = saved || "A1";
    setCurrentLevel(level);
    trackEvent("quiz_started", { level });
    await loadLearnedWords(level);
    await loadSounds();
  };

  const unloadSounds = () => {
    if (soundCorrect.current) soundCorrect.current.remove();
    if (soundWrong.current) soundWrong.current.remove();
  };

  const loadSounds = async () => {
    try {
      await setAudioModeAsync({ playsInSilentMode: true });
      const c = createAudioPlayer(require("../assets/sounds/correct.wav"));
      c.volume = 0.25;
      soundCorrect.current = c;
      const w = createAudioPlayer(require("../assets/sounds/wrong.wav"));
      w.volume = 1;
      soundWrong.current = w;
    } catch (e) {
      console.error("خطأ في تحميل الأصوات:", e);
    }
  };

  const playSound = async (type) => {
    try {
      const s = type === "correct" ? soundCorrect.current : soundWrong.current;
      if (s) {
        s.seekTo(0);
        s.play();
      }
    } catch (e) {
      console.error("خطأ في تشغيل الصوت:", e);
    }
  };

  useEffect(() => {
    if (!loading && !isFinished && questions.length > 0) {
      if (questionType === QTYPE.LISTENING) {
        const q = questions[currentIndex];
        Speech.speak(q.word, { language: "en-GB", rate: 0.75 });
      }
    }
  }, [currentIndex, questionType, loading, isFinished]);

  const getAllLevelVocab = (level) => {
    const config = getLevelConfig(level);
    const words = [];
    for (const cat of config.categories) {
      const data = getCategoryData(level, cat.key);
      words.push(...data.map((item) => ({ ...item, categoryKey: cat.key })));
    }
    return words;
  };

  const getAllTranslations = (level) => {
    const config = getLevelConfig(level);
    const translations = [];
    for (const cat of config.categories) {
      const data = getCategoryData(level, cat.key);
      for (const item of data) translations.push(item.translation);
    }
    return [...new Set(translations)];
  };

  const getAllEnglishWords = (level) => {
    const config = getLevelConfig(level);
    const words = [];
    for (const cat of config.categories) {
      const data = getCategoryData(level, cat.key);
      for (const item of data) words.push(item.word);
    }
    return [...new Set(words)];
  };

  const addXp = async (amount) => {
    try {
      const XP_KEY = "@user_xp";
      const existing = await AsyncStorage.getItem(XP_KEY);
      const currentXp = existing ? parseInt(existing, 10) : 0;
      const newXp = currentXp + amount;
      await AsyncStorage.setItem(XP_KEY, String(newXp));
    } catch (error) {
      console.error("خطأ في إضافة XP:", error);
    }
  };

  const loadLearnedWords = async (level) => {
    try {
      const quizWords = await getQuizWords(level, 10);
      const allVocab = getAllLevelVocab(level);

      const learnedWords = [];
      for (const sw of quizWords) {
        const word = allVocab.find(
          (w) => w.id === sw.wordId && w.categoryKey === sw.catKey,
        );
        if (word) {
          learnedWords.push({ ...word, categoryType: sw.catKey });
        }
      }

      if (learnedWords.length === 0) {
        Alert.alert("لا توجد كلمات", "لم تتعلم أي كلمات بعد!", [
          { text: "رجوع", onPress: () => router.back() },
        ]);
        setLoading(false);
        return;
      }

      const shuffled = shuffleArray(learnedWords);
      setQuestions(shuffled);
      generateQuestion(shuffled[0], 0, shuffled.length);
      setLoading(false);
    } catch (error) {
      console.error("خطأ في تحميل الكلمات:", error);
      setLoading(false);
    }
  };

  const generateQuestion = (currentQ, qIndex, totalQ) => {
    setSelectedAnswer(null);
    setAnswered(false);
    const types = [
      QTYPE.AR_TO_EN,
      QTYPE.EN_TO_AR,
      QTYPE.TRUE_FALSE,
      QTYPE.LISTENING,
      QTYPE.MATCHING,
    ];
    const type = types[qIndex % types.length];

    if (totalQ > 8) {
      const shuffledTypes = shuffleArray(types);
      const t = shuffledType(totalQ, qIndex, shuffledTypes);
      setQuestionType(t);
      generateByType(t, currentQ);
    } else {
      setQuestionType(type);
      generateByType(type, currentQ);
    }
  };

  const shuffledType = (totalQ, qIndex, shuffledTypes) => {
    const cycle = shuffledTypes[qIndex % shuffledTypes.length];
    const remaining = totalQ - qIndex;
    if (remaining <= 2) return QTYPE.AR_TO_EN;
    return cycle;
  };

  const generateByType = (type, currentQ) => {
    const word = currentQ.word;
    const translation = currentQ.translation;
    switch (type) {
      case QTYPE.AR_TO_EN:
        generateArToEn(word, translation, currentQ);
        break;
      case QTYPE.EN_TO_AR:
        generateEnToAr(word, translation);
        break;
      case QTYPE.TRUE_FALSE:
        generateTrueFalse(word, translation, currentQ);
        break;
      case QTYPE.LISTENING:
        generateListening(word, translation, currentQ);
        break;
      case QTYPE.MATCHING:
        generateMatching(word, translation, currentQ);
        break;
    }
  };

  const getWrongEnglishWords = (correct) => {
    const all = getAllEnglishWords(currentLevel).filter(
      (w) => w.toLowerCase() !== correct.toLowerCase(),
    );
    return shuffleArray([...new Set(all)]).slice(0, 3);
  };

  const getWrongArabicWords = (correct) => {
    const all = getAllTranslations(currentLevel).filter((t) => t !== correct);
    return shuffleArray([...new Set(all)]).slice(0, 3);
  };

  const generateArToEn = (word, translation, currentQ) => {
    const wrong = getWrongEnglishWords(word);
    const allOptions = shuffleArray([word, ...wrong]);
    setOptions(allOptions);
    setCorrectAnswer(word);
    setWrongPairArabic("");
  };

  const generateEnToAr = (word, translation) => {
    const wrong = getWrongArabicWords(translation);
    const allOptions = shuffleArray([translation, ...wrong]);
    setOptions(allOptions);
    setCorrectAnswer(translation);
    setWrongPairArabic("");
  };

  const generateTrueFalse = (word, translation, currentQ) => {
    const isCorrect = Math.random() > 0.5;
    if (isCorrect) {
      setWrongPairArabic(translation);
      setOptions(["صح", "خطأ"]);
      setCorrectAnswer("صح");
    } else {
      const wrongTranslations = getAllTranslations(currentLevel).filter(
        (t) => t !== translation,
      );
      const wrong = shuffleArray(wrongTranslations)[0] || "";
      setWrongPairArabic(wrong);
      setOptions(["صح", "خطأ"]);
      setCorrectAnswer("خطأ");
    }
  };

  const generateListening = (word, translation, currentQ) => {
    const wrong = getWrongEnglishWords(word);
    const allOptions = shuffleArray([word, ...wrong]);
    setOptions(allOptions);
    setCorrectAnswer(word);
    setWrongPairArabic("");
  };

  const generateMatching = (word, translation, currentQ) => {
    const allWords = getAllLevelVocab(currentLevel)
      .filter((w) => w.word !== word)
      .slice(0, 4);
    const pairs = shuffleArray([
      { en: word, ar: translation },
      ...allWords.map((w) => ({ en: w.word, ar: w.translation })),
    ]);
    setOptions(pairs.map((p) => p.en));
    setCorrectAnswer(word);
    setWrongPairArabic("");
  };

  const handleAnswer = (answer) => {
    if (answered) return;
    setSelectedAnswer(answer);
    setAnswered(true);
    if (answer === correctAnswer) setScore((prev) => prev + 1);
    else playSound("wrong");
  };

  const handleNext = async () => {
    if (currentIndex + 1 < questions.length) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      generateQuestion(questions[nextIndex], nextIndex, questions.length);
    } else {
      setIsFinished(true);
      Speech.stop();
      trackEvent("quiz_completed", { level: currentLevel, score, total: questions.length });
      await awardQuizXp();
    }
  };

  const awardQuizXp = async () => {
    try {
      const newXp = score * XP_QUIZ_CORRECT + XP_QUIZ_COMPLETE;
      const historyKey = `@${currentLevel}_quiz_history`;
      const raw = await AsyncStorage.getItem(historyKey);
      const history = raw ? JSON.parse(raw) : [];
      const prevMax = history
        .filter((e) => e.type === "global")
        .reduce((max, e) => Math.max(max, e.xpEarned), 0);
      const toAward = Math.max(0, newXp - prevMax);
      if (toAward > 0) await addXp(toAward);
      await saveQuizHistory(newXp);
      await removePendingQuiz("global");
    } catch (e) {
      console.error("خطأ في حفظ نتيجة الاختبار:", e);
    }
  };

  const removePendingQuiz = async (type) => {
    try {
      const pendingKey = `@${currentLevel}_pending_quizzes`;
      const raw = await AsyncStorage.getItem(pendingKey);
      if (!raw) return;
      const pending = JSON.parse(raw);
      let idx = -1;
      for (let i = pending.length - 1; i >= 0; i--) {
        if (pending[i].type === type) {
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

  const saveQuizHistory = async (xpEarned) => {
    try {
      const entry = {
        type: "global",
        date: new Date().toISOString().split("T")[0],
        score,
        total: questions.length,
        correctFirstTry: null,
        mistakes: null,
        xpEarned,
        maxXp: questions.length * XP_QUIZ_CORRECT + XP_QUIZ_COMPLETE,
      };
      const historyKey = `@${currentLevel}_quiz_history`;
      const raw = await AsyncStorage.getItem(historyKey);
      const history = raw ? JSON.parse(raw) : [];
      const prevIdx = history.findIndex((e) => e.type === "global");
      if (prevIdx !== -1 && history[prevIdx].xpEarned >= xpEarned) return;
      if (prevIdx !== -1) history[prevIdx] = entry;
      else history.push(entry);
      await AsyncStorage.setItem(historyKey, JSON.stringify(history));
    } catch {}
  };

  const renderQuestionContent = () => {
    const q = questions[currentIndex];
    switch (questionType) {
      case QTYPE.AR_TO_EN:
        return (
          <>
            <Text style={styles.questionLabel}>اختر الترجمة الإنجليزية:</Text>
            <View style={styles.wordCard}>
              <Text style={styles.wordArabic}>{q.translation}</Text>
            </View>
          </>
        );
      case QTYPE.EN_TO_AR:
        return (
          <>
            <Text style={styles.questionLabel}>اختر الترجمة العربية:</Text>
            <View style={[styles.wordCard, { borderColor: colors.success }]}>
              <Text style={styles.wordEnglish}>{q.word}</Text>
            </View>
          </>
        );
      case QTYPE.TRUE_FALSE:
        return (
          <>
            <Text style={styles.questionLabel}>هل الترجمة صحيحة؟</Text>
            <View style={[styles.wordCard, { borderColor: colors.purple }]}>
              <Text style={styles.wordEnglish}>{q.word}</Text>
              <View style={styles.tfDivider} />
              <Text style={[styles.wordArabic, { fontSize: 24 }]}>
                {wrongPairArabic}
              </Text>
            </View>
          </>
        );
      case QTYPE.LISTENING:
        return (
          <>
            <Text style={styles.questionLabel}>
              استمع واختر الإجابة الصحيحة:
            </Text>
            <TouchableOpacity
              style={[styles.wordCard, { borderColor: colors.orange }]}
              onPress={() => {
                Speech.stop();
                Speech.speak(q.word, { language: "en-GB", rate: 0.75 });
              }}
            >
              <Ionicons name="volume-high" size={50} color={colors.orange} />
              <Text style={styles.listenText}>اضغط لإعادة الاستماع</Text>
            </TouchableOpacity>
          </>
        );
      case QTYPE.MATCHING:
        return (
          <>
            <Text style={styles.questionLabel}>اختر الكلمة المناسبة:</Text>
            <View style={[styles.wordCard, { borderColor: colors.memorizedBg }]}>
              <Text style={styles.wordArabic}>{q.translation}</Text>
            </View>
          </>
        );
    }
  };

  const getOptionStyle = (option) => {
    const base = styles.optionButton;
    if (!answered) return base;
    if (questionType === QTYPE.TRUE_FALSE) {
      if (option === correctAnswer) return [base, styles.optionCorrect];
      if (option === selectedAnswer && option !== correctAnswer)
        return [base, styles.optionWrong];
      return base;
    }
    if (option === correctAnswer) return [base, styles.optionCorrect];
    if (option === selectedAnswer && option !== correctAnswer)
      return [base, styles.optionWrong];
    return base;
  };

  const getOptionTextStyle = (option) => {
    if (!answered) return styles.optionText;
    if (questionType === QTYPE.TRUE_FALSE) {
      if (option === correctAnswer)
        return [styles.optionText, styles.optionTextCorrect];
      if (option === selectedAnswer && option !== correctAnswer)
        return [styles.optionText, styles.optionTextWrong];
      return styles.optionText;
    }
    if (option === correctAnswer)
      return [styles.optionText, styles.optionTextCorrect];
    if (option === selectedAnswer && option !== correctAnswer)
      return [styles.optionText, styles.optionTextWrong];
    return styles.optionText;
  };

  const getTypeLabel = () => {
    switch (questionType) {
      case QTYPE.AR_TO_EN:
        return "اختيار";
      case QTYPE.EN_TO_AR:
        return "عكسي";
      case QTYPE.TRUE_FALSE:
        return "صح/خطأ";
      case QTYPE.LISTENING:
        return "سماعي";
      case QTYPE.MATCHING:
        return "توصيل";
    }
  };

  const getTypeIcon = () => {
    switch (questionType) {
      case QTYPE.AR_TO_EN:
        return "swap-horizontal";
      case QTYPE.EN_TO_AR:
        return "swap-vertical";
      case QTYPE.TRUE_FALSE:
        return "checkmark-circle";
      case QTYPE.LISTENING:
        return "ear";
      case QTYPE.MATCHING:
        return "link";
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>جاري تحضير الاختبار...</Text>
      </View>
    );
  }

  if (isFinished) {
    const percentage = Math.round((score / questions.length) * 100);
    return (
      <View
        style={[
          styles.container,
          styles.centerContent,
          { paddingTop: insets.top },
        ]}
      >
        <Ionicons
          name={percentage >= 70 ? "trophy" : "school"}
          size={80}
          color={percentage >= 70 ? colors.warning : colors.accent}
        />
        <Text style={styles.resultTitle}>النتيجة</Text>
        <Text style={styles.resultScore}>
          {score} / {questions.length}
        </Text>
        <Text style={styles.resultPercent}>{percentage}%</Text>
        <Text style={styles.resultMessage}>
          {percentage >= 90 ? "ممتاز! أداء رائع!" : ""}
          {percentage >= 70 && percentage < 90 ? "جيد جداً! استمر" : ""}
          {percentage >= 50 && percentage < 70
            ? "ليس سيئاً، حاول مرة أخرى"
            : ""}
          {percentage < 50 ? "تحتاج للمراجعة، استمر بالتعلم" : ""}
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.retryButtonText}>متابعة</Text>
        </TouchableOpacity>
        {score < questions.length && (
          <TouchableOpacity
            style={styles.homeButton}
            onPress={() => {
              setCurrentIndex(0);
              setScore(0);
              setIsFinished(false);
              setLoading(true);
              setQuestionType(QTYPE.AR_TO_EN);
              initQuiz();
            }}
          >
            <Text style={styles.homeButtonText}>إعادة الاختبار</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            Speech.stop();
            router.back();
          }}
          style={styles.backButton}
        >
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>اختبار الكلمات</Text>
          <View style={styles.typeBadge}>
            <Ionicons
              name={getTypeIcon()}
              size={14}
              color={colors.textOnAccent}
            />
            <Text style={styles.typeBadgeText}>{getTypeLabel()}</Text>
          </View>
        </View>
        <Text style={styles.headerProgress}>
          {currentIndex + 1}/{questions.length}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.progressBarContainer}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${((currentIndex + 1) / questions.length) * 100}%` },
            ]}
          />
        </View>
        {renderQuestionContent()}
        <View style={styles.optionsContainer}>
          {options.map((option, idx) => (
            <TouchableOpacity
              key={idx}
              style={getOptionStyle(option)}
              onPress={() => handleAnswer(option)}
              activeOpacity={0.7}
            >
              <Text style={getOptionTextStyle(option)}>{option}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {answered && (
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>
              {currentIndex + 1 === questions.length ? "عرض النتيجة" : "التالي"}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={20}
              color={colors.textOnAccent}
            />
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    centerContent: {
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 30,
    },
    loadingText: { color: colors.accent, fontSize: 16, marginTop: 10 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: { padding: 4 },
    headerCenter: { flex: 1, alignItems: "center" },
    headerTitle: { fontSize: 16, fontWeight: "bold", color: colors.accent },
    typeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingHorizontal: 8,
      paddingVertical: 2,
      marginTop: 4,
    },
    typeBadgeText: {
      fontSize: 11,
      fontWeight: "bold",
      color: colors.textOnAccent,
    },
    headerProgress: {
      backgroundColor: colors.accent + "20",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.accent,
      fontSize: 12,
      fontWeight: "bold",
      color: colors.accent,
    },
    scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
    progressBarContainer: {
      height: 6,
      backgroundColor: colors.card,
      borderRadius: 3,
      overflow: "hidden",
      marginBottom: 25,
    },
    progressBarFill: {
      height: "100%",
      backgroundColor: colors.accent,
      borderRadius: 3,
    },
    questionLabel: {
      fontSize: 14,
      color: colors.textTertiary,
      textAlign: "center",
      marginBottom: 20,
    },
    wordCard: {
      backgroundColor: colors.card,
      borderRadius: 12,
      paddingVertical: 30,
      paddingHorizontal: 20,
      alignItems: "center",
      marginBottom: 30,
      borderWidth: 1.5,
      borderColor: colors.accent,
    },
    wordArabic: { fontSize: 32, fontWeight: "bold", color: colors.textPrimary },
    wordEnglish: {
      fontSize: 28,
      fontWeight: "bold",
      color: colors.textPrimary,
    },
    tfDivider: {
      width: 40,
      height: 2,
      backgroundColor: colors.accent,
      marginVertical: 15,
    },
    listenText: { fontSize: 14, color: colors.orange, marginTop: 10 },
    optionsContainer: { gap: 12 },
    optionButton: {
      backgroundColor: colors.card,
      borderRadius: 12,
      paddingVertical: 16,
      paddingHorizontal: 20,
      alignItems: "center",
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    optionCorrect: {
      borderColor: colors.success,
      backgroundColor: "rgba(76, 175, 80, 0.15)",
    },
    optionWrong: {
      borderColor: colors.error,
      backgroundColor: "rgba(244, 67, 54, 0.15)",
    },
    optionText: { fontSize: 18, color: colors.textPrimary },
    optionTextCorrect: { color: colors.success, fontWeight: "bold" },
    optionTextWrong: { color: colors.error, fontWeight: "bold" },
    nextButton: {
      flexDirection: "row",
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 25,
    },
    nextButtonText: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.textOnAccent,
    },
    resultTitle: {
      fontSize: 28,
      fontWeight: "bold",
      color: colors.textPrimary,
      marginTop: 20,
      marginBottom: 10,
    },
    resultScore: { fontSize: 48, fontWeight: "bold", color: colors.accent },
    resultPercent: {
      fontSize: 20,
      color: colors.textSecondary,
      marginTop: 5,
      marginBottom: 20,
    },
    resultMessage: {
      fontSize: 16,
      color: colors.textPrimary,
      textAlign: "center",
      lineHeight: 24,
      marginBottom: 30,
    },
    retryButton: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: "center",
      width: "100%",
      marginBottom: 12,
    },
    retryButtonText: {
      fontSize: 16,
      fontWeight: "bold",
      color: colors.textOnAccent,
    },
    homeButton: {
      backgroundColor: colors.card,
      borderRadius: 12,
      paddingVertical: 16,
      alignItems: "center",
      borderWidth: 1.5,
      borderColor: colors.accent,
      width: "100%",
    },
    homeButtonText: { fontSize: 16, fontWeight: "bold", color: colors.accent },
  });

export default memo(QuizScreen);
