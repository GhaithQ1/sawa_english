import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, router } from "expo-router";
import * as Speech from "expo-speech";
import { useState, useEffect, useRef, useMemo, useCallback, memo } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { getCategoryData } from "../data/levelData";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackEvent, trackScreen } from "../src/analytics";
import { LESSON_SIZE, getLessons, getLessonProgress, ARABIC_ORDINALS } from "../src/data/lessonHelper";
import { XP_LEARN, XP_MEMORIZE } from "../data/levels";
import { initWordState } from "../src/spacedRepetition";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";

function LessonScreen() {
  const { colors } = useScreenTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { type, title, level, lessonIndex: lessonIndexParam } = params;
  const lessonIndex = parseInt(lessonIndexParam || "0", 10);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [words, setWords] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [learnedItems, setLearnedItems] = useState({});
  const [memorizedItems, setMemorizedItems] = useState({});
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(null);
  const [reviewedSet, setReviewedSet] = useState(new Set());
  const [confirmedMessage, setConfirmedMessage] = useState("");
  const [confirmedType, setConfirmedType] = useState(null);

  useEffect(() => {
    trackScreen("lesson");
    loadData();
  }, []);

  useEffect(() => { setConfirmedMessage(""); setConfirmedType(null); }, [currentIdx]);

  const loadData = async () => {
    const allWords = getCategoryData(level, type) || [];
    const lessons = getLessons(allWords);
    const lessonWords = lessons[lessonIndex] || [];
    setWords(lessonWords);

    const catLearnedKey = `@${level}_learned_${type}`;
    const catMemorizedKey = `@${level}_memorized_${type}`;
    const [learnedData, memorizedData, prog] = await Promise.all([
      AsyncStorage.getItem(catLearnedKey),
      AsyncStorage.getItem(catMemorizedKey),
      getLessonProgress(level, type),
    ]);
    if (learnedData) setLearnedItems(JSON.parse(learnedData));
    if (memorizedData) setMemorizedItems(JSON.parse(memorizedData));
    setProgress(prog);
    setLoading(false);
  };

  const playAudio = useCallback(async (text) => {
    try {
      await Speech.stop();
      await Speech.speak(text, { language: "en-GB", rate: 0.75 });
    } catch {}
  }, []);

  const toggleLearned = useCallback(async (wordId) => {
    const key = `@${level}_learned_${type}`;
    const current = { ...learnedItems };
    if (current[wordId]) {
      delete current[wordId];
    } else {
      current[wordId] = true;
      await saveDailyProgress("learned");
      const xpRaw = await AsyncStorage.getItem("@user_xp");
      const currentXP = xpRaw ? parseInt(xpRaw, 10) : 0;
      await AsyncStorage.setItem("@user_xp", String(currentXP + XP_LEARN));
      await initWordState(level, type, wordId, "learning");
      setConfirmedMessage("تمت إضافتها إلى الكلمات التي تعلمتها");
      setConfirmedType("learn");
      const mem = { ...memorizedItems };
      delete mem[wordId];
      setMemorizedItems(mem);
      await AsyncStorage.setItem(`@${level}_memorized_${type}`, JSON.stringify(mem));
    }
    setLearnedItems(current);
    await AsyncStorage.setItem(key, JSON.stringify(current));
    markReviewed(wordId);
  }, [learnedItems, memorizedItems, level, type]);

  const toggleMemorized = useCallback(async (wordId) => {
    const key = `@${level}_memorized_${type}`;
    const current = { ...memorizedItems };
    if (current[wordId]) {
      delete current[wordId];
    } else {
      current[wordId] = true;
      await saveDailyProgress("memorized");
      const xpRaw = await AsyncStorage.getItem("@user_xp");
      const currentXP = xpRaw ? parseInt(xpRaw, 10) : 0;
      await AsyncStorage.setItem("@user_xp", String(currentXP + XP_MEMORIZE));
      await initWordState(level, type, wordId, "known");
      setConfirmedMessage("تمت إضافتها للكلمات التي أعرفها");
      setConfirmedType("memorize");
      const lrn = { ...learnedItems };
      delete lrn[wordId];
      setLearnedItems(lrn);
      await AsyncStorage.setItem(`@${level}_learned_${type}`, JSON.stringify(lrn));
    }
    setMemorizedItems(current);
    await AsyncStorage.setItem(key, JSON.stringify(current));
    markReviewed(wordId);
  }, [learnedItems, memorizedItems, level, type]);

  const markReviewed = (wordId) => {
    setReviewedSet(prev => {
      const next = new Set(prev);
      next.add(wordId);
      return next;
    });
  };

  const saveDailyProgress = async (type) => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const key = `progress_${today}`;
    const existing = await AsyncStorage.getItem(key);
    const data = existing ? JSON.parse(existing) : { learned: 0, memorized: 0 };
    data[type] = (data[type] || 0) + 1;
    await AsyncStorage.setItem(key, JSON.stringify(data));
  };

  const allReviewed = words.length > 0 && reviewedSet.size >= words.length;
  const word = words[currentIdx];
  const isLearned = word ? !!learnedItems[word.id] : false;
  const isMemorized = word ? !!memorizedItems[word.id] : false;
  const isReviewed = word ? reviewedSet.has(word.id) : false;
  const hasAction = isLearned || isMemorized;
  const confirmColor = isMemorized ? colors.accent : "#4CAF50";

  useEffect(() => { if (word) playAudio(word.word); }, [word?.id]);

  const startQuiz = () => {
    router.push({
      pathname: "lesson_quiz",
      params: { type, title, level, lessonIndex: lessonIndexParam },
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (words.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: "center", alignItems: "center" }]}>
        <Text style={{ color: colors.textPrimary, fontSize: 16 }}>لا توجد كلمات في هذا الدرس</Text>
      </View>
    );
  }

  const totalLessons = Math.ceil(getCategoryData(level, type).length / LESSON_SIZE);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.progressBadge}>
          <Text style={styles.progressBadgeText}>{currentIdx + 1}/{words.length}</Text>
        </View>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
          <Text style={styles.headerSub}>الدرس {ARABIC_ORDINALS[lessonIndex] || (lessonIndex + 1)} من {totalLessons}</Text>
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.wordCard}>
          <TouchableOpacity onPress={() => playAudio(word.word)} style={styles.audioBtn}>
            <Ionicons name="volume-high-outline" size={32} color={colors.accent} />
          </TouchableOpacity>

          <Text style={styles.wordEn}>{word.word}</Text>
          <Text style={styles.wordAr}>{word.translation}</Text>

          <View style={styles.actionButtons}>
            {hasAction ? (
              <View style={styles.confirmedContainer}>
                <Ionicons name="checkmark-circle" size={28} color={confirmColor} />
                <Text style={[styles.confirmedText, { color: confirmColor }]}>{confirmedMessage}</Text>
              </View>
            ) : (
              <>
      <TouchableOpacity style={[styles.actionBtn, styles.knowBtn]} onPress={() => toggleMemorized(word.id)}>
         
                  <Text style={[styles.actionBtnText, { color: "#554300" }]}>أعرفها</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.actionBtn, styles.learnBtn]} onPress={() => toggleLearned(word.id)}>
                  
                  <Text style={[styles.actionBtnText, { color: "#fff" }]}>اتعلمها</Text>
                </TouchableOpacity>
          
              </>
            )}
          </View>

          <View style={styles.sentences}>
          <Text style={styles.exaples}>الأمثلة:</Text>
            {word.sentences && word.sentences.map((s, i) => (
              <View key={i} style={styles.sentenceRow}>
                <View style={styles.sentenceNum}>
                  <Text style={styles.sentenceNumText}>{i + 1}</Text>
                </View>
                <View style={styles.sentenceContent}>
                  <View style={styles.sentenceTextRow}>
                    <Text style={styles.sentenceEn}>{s.english}</Text>
                    <TouchableOpacity onPress={() => playAudio(s.english)} style={styles.sentenceAudio}>
                      <Ionicons name="volume-medium-outline" size={16} color={colors.accent} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.sentenceAr}>{s.arabic}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.navRow}>
          <TouchableOpacity
            style={[styles.navBtn, currentIdx === 0 && styles.navBtnDisabled]}
            onPress={() => setCurrentIdx(Math.max(0, currentIdx - 1))}
            disabled={currentIdx === 0}
          >
            <Ionicons name="chevron-back" size={20} color={currentIdx === 0 ? colors.textTertiary : colors.accent} />
            <Text style={[styles.navBtnText, currentIdx === 0 && { color: colors.textTertiary }]}>سابق</Text>
          </TouchableOpacity>

          <View style={styles.dots}>
            {words.map((_, i) => (
              <View key={i} style={[styles.dot, i === currentIdx ? styles.dotActive : (reviewedSet.has(words[i]?.id) ? styles.dotDone : styles.dotInactive)]} />
            ))}
          </View>

          {currentIdx < words.length - 1 ? (
            <TouchableOpacity
              style={[styles.navBtn, !hasAction && styles.navBtnDisabled]}
              onPress={() => hasAction && setCurrentIdx(currentIdx + 1)}
              disabled={!hasAction}
            >
              <Text style={[styles.navBtnText, !hasAction && { color: colors.textTertiary }]}>التالي</Text>
              <Ionicons name="chevron-forward" size={20} color={!hasAction ? colors.textTertiary : colors.accent} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={[styles.quizBtn, !hasAction && { opacity: 0.4 }]} 
              onPress={hasAction ? startQuiz : undefined} 
              disabled={!hasAction}
              activeOpacity={0.8}
            >
              <Ionicons name="flask-outline" size={18} color={!hasAction ? colors.textTertiary : "#202c39"} />
              <Text style={[styles.quizBtnText, !hasAction && { color: colors.textTertiary }]}>اختبر نفسك</Text>
            </TouchableOpacity>
          )}
        </View>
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
  content: { flex: 1, paddingHorizontal: 10, paddingTop: 16, paddingBottom: 80 },
  wordCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  audioBtn: {
    alignSelf: "center",
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent + "15",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 5,
  },
  wordEn: {
    fontSize: 28,
    fontWeight: "bold",
    color: colors.textPrimary,
    textAlign: "center",
    marginBottom: 5,
  },
  wordAr: {
    fontSize: 20,
    color: colors.textTertiary,
    textAlign: "center",
    marginBottom: 10,
  },
  sentences: { gap: 12 },
  exaples: { fontSize: 18,fontWeight:'bold', color: colors.textPrimary, textAlign: "right", marginTop: 4 },
  sentenceRow: { flexDirection: "row", gap: 10},
  sentenceNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  sentenceNumText: { color: colors.textOnAccent, fontSize: 12, fontWeight: "bold" },
  sentenceContent: { flex: 1 },
  sentenceTextRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sentenceEn: { fontSize: 14, color: colors.textPrimary, flex: 1, lineHeight: 20 },
  sentenceAudio: { padding: 4, marginLeft: 8 },
  sentenceAr: { fontSize: 13, color: colors.textTertiary, textAlign: "right", marginTop: 4 },
  actionButtons: { flexDirection: "row", justifyContent: "center", gap: 30, marginBottom: 10 },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 30,
    borderRadius: 20,
    borderWidth: 1,
  },
  learnBtn: { backgroundColor: colors.success, borderColor: colors.success },
  knowBtn: { backgroundColor: colors.accent, borderColor: colors.accent },
  actionBtnActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  actionBtnText: { fontSize: 18, fontWeight: 'bold' ,color:colors.textTertiary},
  footer: {
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotActive: { backgroundColor: colors.accent, width: 20 },
  dotDone: { backgroundColor: colors.accent + "80" },
  dotInactive: { backgroundColor: colors.border },
  navRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center",marginBottom:5 },
  navBtn: { flexDirection: "row", alignItems: "center", gap: 4, padding: 8 },
  navBtnDisabled: { opacity: 0.4 },
  navBtnText: { fontSize: 15, color: colors.accent, fontWeight: "600" },
  quizBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.accent,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
  },
  quizBtnText: { fontSize: 15, fontWeight: "bold", color: "#202c39" },
  confirmedContainer: { alignItems: "center", justifyContent: "center" },
  confirmedText: { fontSize: 16, fontWeight: "600", textAlign: "center" },
  bannerContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    backgroundColor: colors.background,
  },
});

export default memo(LessonScreen);
