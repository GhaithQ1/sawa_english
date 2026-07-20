import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, router, useFocusEffect } from "expo-router";
import * as Speech from "expo-speech";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useRewardedAd, BannerAd, BannerAdSize } from "react-native-google-mobile-ads";
import NetInfo from "@react-native-community/netinfo";
import { getLevelConfig, getCategoryData } from "../data/levelData";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackScreen } from "../src/analytics";
import {
  getLessons,
  getLessonProgress,
  isLessonUnlocked,
  isLessonComplete,
  ARABIC_ORDINALS,
} from "../src/data/lessonHelper";


function VocabularyDetails() {
  const { colors } = useScreenTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [category, setCategory] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [level, setLevel] = useState("A1");
  const [learnedItems, setLearnedItems] = useState({});
  const [memorizedItems, setMemorizedItems] = useState({});

  const [pendingLessonIdx, setPendingLessonIdx] = useState(null);
  const [pendingAd, setPendingAd] = useState(false);
  const [showNoConnection, setShowNoConnection] = useState(false);
  const ad = useRewardedAd("ca-app-pub-2457056647075551/5986015928");


  const loadData = async () => {
    try {
      const saved = await AsyncStorage.getItem("@selected_level");
      const lvl = saved || "A1";
      setLevel(lvl);
      const catKey = params.type;
      const config = getLevelConfig(lvl);
      const catInfo = config.categories.find((c) => c.key === catKey);
      const catData = getCategoryData(lvl, catKey) || [];
      setCategory({
        key: catKey,
        ar: catInfo?.ar || params.title || catKey,
        en: catInfo?.en || "",
        data: catData,
      });
      setLessons(getLessons(catData));
      const [prog, learnedData, memorizedData] = await Promise.all([
        getLessonProgress(lvl, catKey),
        AsyncStorage.getItem(`@${lvl}_learned_${catKey}`).then(r => r ? JSON.parse(r) : {}),
        AsyncStorage.getItem(`@${lvl}_memorized_${catKey}`).then(r => r ? JSON.parse(r) : {}),
      ]);
      setProgress(prog);
      setLearnedItems(learnedData);
      setMemorizedItems(memorizedData);
    } catch (e) {
      console.error("خطأ في تحميل البيانات:", e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      trackScreen("vocabulary_details");
      loadData();
      return () => {
        Speech.stop();
      };
    }, [])
  );

  useEffect(() => {
    if (ad.isEarnedReward && pendingLessonIdx !== null) {
      const idx = pendingLessonIdx;
      setPendingAd(false);
      setPendingLessonIdx(null);
      router.push({
        pathname: "lesson",
        params: { type: category.key, title: category.ar, level, lessonIndex: idx },
      });
    }
  }, [ad.isEarnedReward]);

  useEffect(() => {
    if (pendingAd && ad.isLoaded) {
      ad.show();
    }
  }, [pendingAd, ad.isLoaded]);

  useEffect(() => {
    if (pendingAd && ad.isEarnedReward) {
      ad.load();
    }
  }, [ad.isEarnedReward]);

  const totalWords = category?.data?.length || 0;
  const totalLearned = category?.data?.filter(w => learnedItems[w.id]).length || 0;

  const handleLessonPress = (index) => {
    const prog = progress || { completed: [], bestScores: {} };
    if (isLessonComplete(prog, index) || index === 0 || index === 1) {
      router.push({
        pathname: "lesson",
        params: { type: category.key, title: category.ar, level, lessonIndex: index },
      });
    } else {
      setPendingLessonIdx(index);
    }
  };

  const startAdFlow = async () => {
    try {
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        setShowNoConnection(true);
        return;
      }
    } catch {}
    setPendingAd(true);
    if (ad.isLoaded) {
      ad.show();
    } else {
      ad.load();
    }
  };

  const cancelAdFlow = () => {
    setPendingLessonIdx(null);
    setPendingAd(false);
  };

  if (loading) {
    return (
      <View
        style={[styles.container, styles.center, { paddingTop: insets.top }]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.headerBadge}>
          <Text style={styles.headerBadgeText}>
            {totalLearned}/{totalWords}
          </Text>
        </View>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{category?.ar}</Text>
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>اختر درساً لبدء التعلم</Text>
        {lessons.map((lessonWords, index) => {
          const prog = progress || { completed: [], bestScores: {} };
          const unlocked = isLessonUnlocked(prog, index, category.data);
          const completed = isLessonComplete(prog, index);
          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.lessonCard,
                completed && styles.lessonCardCompleted,
                !unlocked && styles.lessonCardLocked,
              ]}
              onPress={() => unlocked && handleLessonPress(index)}
              activeOpacity={0.7}
            >
              <View style={styles.lessonTop}>
                <View
                  style={[
                    styles.lessonNumber,
                    completed && styles.lessonNumberDone,
                  ]}
                >
                  <Ionicons
                    name={
                      completed
                        ? "checkmark"
                        : unlocked
                          ? "book-outline"
                          : "lock-closed"
                    }
                    size={14}
                    color={
                      completed
                        ? "#202c39"
                        : unlocked
                          ? colors.accent
                          : colors.textTertiary
                    }
                  />
                </View>
                <View style={styles.lessonInfo}>
                  <Text style={styles.lessonTitle}>
                    الدرس {ARABIC_ORDINALS[index] || index + 1}
                  </Text>
                </View>
                <View style={styles.lessonRight}>
                  {completed ? (
                    <Ionicons name="checkmark-done" size={18} color="#4CAF50" />
                  ) : (
                    <Ionicons
                      name={unlocked ? "chevron-forward" : "lock-closed"}
                      size={18}
                      color={unlocked ? colors.accent : colors.textTertiary}
                    />
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {showNoConnection && (
        <View style={styles.noConnectionOverlay}>
          <View style={styles.modalCard}>
            <Ionicons
              name="cloud-offline-outline"
              size={40}
              color={colors.accent}
            />
            <Text style={styles.modalTitle}>لا يوجد اتصال</Text>
            <Text style={styles.modalDesc}>
              تأكد من اتصالك بالإنترنت وحاول مرة أخرى
            </Text>
            <TouchableOpacity
              style={styles.modalBtn}
              onPress={() => setShowNoConnection(false)}
            >
              <Text style={styles.modalBtnText}>حسناً</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {(pendingLessonIdx !== null || pendingAd) && !showNoConnection && (
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconWrap}>
              <Ionicons name="lock-closed" size={28} color={colors.accent} />
            </View>
            <Text style={styles.modalTitle}>درس مقفول</Text>
            <Text style={styles.modalDesc}>
               الإعلانات تساعدنا في إبقاء التعليم مجانياً
            </Text>
            {pendingAd ? (
              <View style={styles.modalBtn}>
                <ActivityIndicator size="small" color="#202c39" />
              </View>
            ) : (
              <TouchableOpacity
                style={styles.modalBtn}
                onPress={startAdFlow}
                activeOpacity={0.8}
              >
                <Ionicons name="play-outline" size={18} color="#202c39" />
                <Text style={styles.modalBtnText}>شاهد إعلان</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={cancelAdFlow}
              activeOpacity={0.7}
            >
              <Text style={styles.modalCancelText}>إلغاء</Text>
            </TouchableOpacity>
          </View>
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
    headerBadge: {
      backgroundColor: colors.accent + "20",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    headerBadgeText: { fontSize: 12, fontWeight: "bold", color: colors.accent },
    scrollContent: { paddingHorizontal: 10, paddingBottom: 80, paddingTop: 4 },
    sectionTitle: {
      fontSize: 14,
      fontWeight: "bold",
      color: colors.textPrimary,
      marginBottom: 12,
      textAlign: "right",
    },
    lessonCard: {
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    lessonCardCompleted: {
      borderColor: "#4CAF50",
      borderWidth: 1.5,
      backgroundColor: "#4CAF50" + "15",
    },
    lessonCardLocked: { opacity: 0.6 },
    lessonTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    lessonNumber: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.accent + "18",
      justifyContent: "center",
      alignItems: "center",
    },
    lessonNumberDone: { backgroundColor: "#4CAF50" },
    lessonInfo: { flex: 1 },
    lessonTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.textPrimary,
      textAlign: "right",
    },
    lessonRight: { flexDirection: "row", alignItems: "center", gap: 6 },
    noConnectionOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      zIndex: 100,
    },
    overlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      alignItems: "center",
      zIndex: 100,
    },
    modalCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 24,
      alignItems: "center",
      width: "80%",
      gap: 12,
    },
    modalIconWrap: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.accent + "18",
      justifyContent: "center",
      alignItems: "center",
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: "bold",
      color: colors.textPrimary,
      textAlign: "center",
    },
    modalDesc: {
      fontSize: 13,
      color: colors.textTertiary,
      textAlign: "center",
      lineHeight: 20,
    },
    modalBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.accent,
      paddingVertical: 10,
      paddingHorizontal: 24,
      borderRadius: 12,
      marginTop: 4,
    },
    modalBtnText: {
      color: "#202c39",
      fontWeight: "bold",
      fontSize: 14,
    },
    modalCancel: {
      paddingVertical: 6,
      paddingHorizontal: 10,
    },
    modalCancelText: {
      fontSize: 13,
      color: colors.textTertiary,
    },
    bannerContainer: {
      padding: 8,
      alignItems: "center",
      backgroundColor: colors.background,
    },
  });

export default VocabularyDetails;
