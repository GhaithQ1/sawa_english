import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, router } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useRef, useState, useCallback } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import QuizPopup from "./components/QuizPopup";
import CategoryQuizPopup from "./components/CategoryQuizPopup";
import { XP_LEARN, XP_MEMORIZE } from "../data/levels";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { getLevelConfig, getCategoryData } from "../data/levelData";

const { width, height } = Dimensions.get("window");
const ITEMS_PER_PAGE = 15;

export default function VocabularyDetails() {
  const params = useLocalSearchParams();
  const [category, setCategory] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [displayedItems, setDisplayedItems] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [speakingId, setSpeakingId] = useState(null);
  const [speakingSentenceId, setSpeakingSentenceId] = useState(null);
  const [learnedItems, setLearnedItems] = useState({});
  const [memorizedItems, setMemorizedItems] = useState({});
  const [buttonsHidden, setButtonsHidden] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [filteredItems, setFilteredItems] = useState([]);
  const [allCategoryItems, setAllCategoryItems] = useState([]);
  const [isDataReady, setIsDataReady] = useState(false);
  const [showQuizPopup, setShowQuizPopup] = useState(false);
  const [showCatQuizPopup, setShowCatQuizPopup] = useState(false);
  const [popupWordCount, setPopupWordCount] = useState(0);
  const [currentLevel, setCurrentLevel] = useState("A1");

  const insets = useSafeAreaInsets();
  const hasLoadedData = useRef(false);
  const searchTimeout = useRef(null);

  const getLevel = async () => {
    const saved = await AsyncStorage.getItem("@selected_level");
    return saved || "A1";
  };

  const highlightWordInSentence = (sentence, word) => {
    if (!word || !sentence) return [{ text: sentence, isHighlighted: false }];
    const parts = [];
    const lowerSentence = sentence.toLowerCase();
    const lowerWord = word.toLowerCase();
    let lastIndex = 0;
    let index = lowerSentence.indexOf(lowerWord);
    while (index !== -1) {
      if (index > lastIndex) {
        parts.push({ text: sentence.substring(lastIndex, index), isHighlighted: false });
      }
      parts.push({ text: sentence.substring(index, index + word.length), isHighlighted: true });
      lastIndex = index + word.length;
      index = lowerSentence.indexOf(lowerWord, lastIndex);
    }
    if (lastIndex < sentence.length) {
      parts.push({ text: sentence.substring(lastIndex), isHighlighted: false });
    }
    return parts;
  };

  useEffect(() => {
    if (params.type && !isInitialized) {
      (async () => {
        try {
          const level = await getLevel();
          setCurrentLevel(level);
          const categoryKey = params.type;
          const categoryData = getCategoryData(level, categoryKey);
          const config = getLevelConfig(level);
          const catInfo = config.categories.find(c => c.key === categoryKey);
          const categoryTitle = catInfo?.ar || params.title || categoryKey;

          if (categoryData) {
            const parsedCategory = {
              id: 0,
              ar: categoryTitle,
              en: catInfo?.en || "",
              key: categoryKey,
              data: categoryData,
            };
            setCategory(parsedCategory);
            setAllCategoryItems(categoryData);
            setIsInitialized(true);
            setIsPageLoading(false);
          } else {
            setIsPageLoading(false);
          }
        } catch (error) {
          console.error("خطأ في تحليل البيانات:", error);
          setIsPageLoading(false);
        }
      })();
    }
  }, [params.type, params.title, isInitialized]);

  const getStorageKeys = () => ({
    LEARNED: `@${currentLevel}_learned_${category?.key}`,
    MEMORIZED: `@${currentLevel}_memorized_${category?.key}`,
  });

  useEffect(() => {
    if (category && category.data && !hasLoadedData.current) {
      hasLoadedData.current = true;
      loadSavedData();
      requestAnimationFrame(() => {
        loadInitialItems();
        setIsDataReady(true);
      });
    }
    return () => { Speech.stop(); };
  }, [category]);

  const loadInitialItems = () => {
    if (!category?.data) return;
    const initialItems = category.data.slice(0, ITEMS_PER_PAGE);
    setDisplayedItems(initialItems);
    setCurrentPage(2);
    setHasMore(ITEMS_PER_PAGE < category.data.length);
  };

  useEffect(() => {
    if (!category?.data || !isDataReady) return;
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      if (searchQuery.trim() === "") {
        setIsSearching(false);
        setFilteredItems([]);
        loadInitialItems();
      } else {
        setIsSearching(true);
        const query = searchQuery.toLowerCase().trim();
        const filtered = allCategoryItems.filter(item =>
          item.word.toLowerCase().includes(query) ||
          item.translation.toLowerCase().includes(query)
        );
        setFilteredItems(filtered);
        setDisplayedItems(filtered);
        setHasMore(false);
      }
    }, 300);
    return () => { if (searchTimeout.current) clearTimeout(searchTimeout.current); };
  }, [searchQuery, category, isDataReady]);

  const loadSavedData = async () => {
    try {
      const keys = getStorageKeys();
      const learned = await AsyncStorage.getItem(keys.LEARNED);
      if (learned !== null) setLearnedItems(JSON.parse(learned));
      const memorized = await AsyncStorage.getItem(keys.MEMORIZED);
      if (memorized !== null) setMemorizedItems(JSON.parse(memorized));
    } catch (error) {
      console.error("خطأ في حفظ ترتيب التعلم:", error);
    }
  };

  const updateDailyProgress = async (type = "learned") => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const savedProgress = await AsyncStorage.getItem(`progress_${today}`);
      let currentProgress = savedProgress ? JSON.parse(savedProgress) : { learned: 0, memorized: 0 };
      currentProgress[type] = (currentProgress[type] || 0) + 1;
      await AsyncStorage.setItem(`progress_${today}`, JSON.stringify(currentProgress));
    } catch (error) {
      console.error("خطأ في إضافة XP:", error);
    }
  };

  const getTotalLearnedCount = async () => {
    try {
      const config = getLevelConfig(currentLevel);
      let total = 0;
      for (const cat of config.categories) {
        const data = await AsyncStorage.getItem(`@${currentLevel}_learned_${cat.key}`);
        if (data) total += Object.keys(JSON.parse(data)).length;
      }
      return total;
    } catch (error) {
      console.error("خطأ في حساب الإجمالي:", error);
      return 0;
    }
  };

  const saveToLearningOrder = async (type, id) => {
    try {
      const orderKey = `@${currentLevel}_learning_order`;
      const existing = await AsyncStorage.getItem(orderKey);
      const order = existing ? JSON.parse(existing) : [];
      order.push({ type, id, timestamp: Date.now() });
      await AsyncStorage.setItem(orderKey, JSON.stringify(order));
    } catch (error) {
      console.error("خطأ في حفظ ترتيب التعلم:", error);
    }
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

  const markAsLearned = async (itemId) => {
    try {
      setButtonsHidden((prev) => ({ ...prev, [itemId]: true }));
      const updatedLearned = { ...learnedItems, [itemId]: true };
      if (memorizedItems[itemId]) {
        const updatedMemorized = { ...memorizedItems };
        delete updatedMemorized[itemId];
        setMemorizedItems(updatedMemorized);
        await AsyncStorage.setItem(getStorageKeys().MEMORIZED, JSON.stringify(updatedMemorized));
      }
      setLearnedItems(updatedLearned);
      await AsyncStorage.setItem(getStorageKeys().LEARNED, JSON.stringify(updatedLearned));
      await updateDailyProgress();
      await saveToLearningOrder(category.key, itemId);
      await addXp(XP_LEARN);

      const totalLearned = await getTotalLearnedCount();
      const milestoneKey = `@${currentLevel}_next_quiz_milestone`;
      const milestoneRaw = await AsyncStorage.getItem(milestoneKey);
      let milestone = milestoneRaw ? parseInt(milestoneRaw, 10) : 10;
      if (totalLearned >= milestone) {
        const nextMilestone = totalLearned + 10;
        await AsyncStorage.setItem(milestoneKey, String(nextMilestone));
        setPopupWordCount(totalLearned);
        setShowQuizPopup(true);
      } else if (!milestoneRaw) {
        await AsyncStorage.setItem(milestoneKey, String(milestone));
      }

      const catMilestoneKey = `@${currentLevel}_next_cat_quiz_${category.key}`;
      const catLearnedCount = Object.keys({ ...learnedItems, [itemId]: true }).length;
      const catMilestoneRaw = await AsyncStorage.getItem(catMilestoneKey);
      let catMilestone = catMilestoneRaw ? parseInt(catMilestoneRaw, 10) : 6;
      if (catLearnedCount >= catMilestone) {
        const nextCatMilestone = catLearnedCount + 5;
        await AsyncStorage.setItem(catMilestoneKey, String(nextCatMilestone));
        setShowCatQuizPopup(true);
      } else if (!catMilestoneRaw) {
        await AsyncStorage.setItem(catMilestoneKey, String(catMilestone));
      }
    } catch (error) {
      console.error("خطأ في حفظ الكلمة:", error);
      Alert.alert("خطأ", "حدث خطأ في حفظ الكلمة");
    }
  };

  const markAsMemorized = async (itemId) => {
    try {
      setButtonsHidden((prev) => ({ ...prev, [itemId]: true }));
      const updatedMemorized = { ...memorizedItems, [itemId]: true };
      if (learnedItems[itemId]) {
        const updatedLearned = { ...learnedItems };
        delete updatedLearned[itemId];
        setLearnedItems(updatedLearned);
        await AsyncStorage.setItem(getStorageKeys().LEARNED, JSON.stringify(updatedLearned));
      }
      setMemorizedItems(updatedMemorized);
      await AsyncStorage.setItem(getStorageKeys().MEMORIZED, JSON.stringify(updatedMemorized));
      await updateDailyProgress("memorized");
      await addXp(XP_MEMORIZE);
    } catch (error) {
      console.error("خطأ في حفظ الكلمة:", error);
      Alert.alert("خطأ", "حدث خطأ في حفظ الكلمة");
    }
  };

  const getCardColor = (itemId) => {
    if (memorizedItems[itemId]) return "#313133";
    if (learnedItems[itemId]) return "#1f3939";
    return "rgb(42, 54, 67)";
  };

  const loadMoreItems = () => {
    if (loading || !hasMore || !category?.data || isSearching || !isDataReady) return;
    setLoading(true);
    setTimeout(() => {
      const end = currentPage * ITEMS_PER_PAGE;
      const newItems = category.data.slice(0, end);
      setDisplayedItems(newItems);
      setCurrentPage((prev) => prev + 1);
      setHasMore(end < category.data.length);
      setLoading(false);
    }, 50);
  };

  const handleScroll = ({ nativeEvent }) => {
    if (isSearching) return;
    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
    const isEnd = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;
    if (isEnd && !loading && hasMore && isDataReady) loadMoreItems();
  };

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const playItemAudio = async (text, id, type = "word") => {
    try {
      if (speakingId !== null || speakingSentenceId !== null) await Speech.stop();
      if (type === "word") { setSpeakingId(id); setSpeakingSentenceId(null); }
      else { setSpeakingSentenceId(id); setSpeakingId(null); }
      const options = {
        language: "en-GB",
        pitch: 1.0,
        rate: type === "word" ? 0.75 : 0.6,
        onDone: () => { if (type === "word") setSpeakingId(null); else setSpeakingSentenceId(null); },
        onError: (error) => {
          console.error("خطأ في النطق:", error);
          if (type === "word") setSpeakingId(null); else setSpeakingSentenceId(null);
          Alert.alert("تنبيه", "حدث خطأ في تشغيل الصوت");
        },
      };
      await Speech.speak(text, options);
    } catch (error) {
      console.error("خطأ في إيقاف الصوت:", error);
      if (type === "word") setSpeakingId(null); else setSpeakingSentenceId(null);
      Alert.alert("تنبيه", "لا يمكن تشغيل الصوت حالياً");
    }
  };

  const stopAudio = async () => {
    try { await Speech.stop(); setSpeakingId(null); setSpeakingSentenceId(null); }
    catch (error) { console.error("خطأ في إيقاف الصوت:", error); }
  };

  const isSentenceSpeaking = (itemId, sentenceIndex) => speakingSentenceId === `${itemId}_${sentenceIndex}`;
  const areButtonsHidden = (itemId) => buttonsHidden[itemId] || learnedItems[itemId] || memorizedItems[itemId];

  const savePendingQuiz = async (quizType) => {
    try {
      const pendingKey = `@${currentLevel}_pending_quizzes`;
      const raw = await AsyncStorage.getItem(pendingKey);
      const pending = raw ? JSON.parse(raw) : [];
      const entry = { type: quizType, date: new Date().toISOString().split("T")[0] };
      if (quizType === "global") {
        entry.wordCount = popupWordCount;
      } else {
        entry.categoryName = category?.ar || "";
        entry.categoryKey = category?.key;
      }
      pending.push(entry);
      await AsyncStorage.setItem(pendingKey, JSON.stringify(pending));
    } catch {}
  };

  const itemsToDisplay = isSearching ? filteredItems : displayedItems;

  if (isPageLoading || !category) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#f3c000" />
        <Text style={styles.loadingText}>جاري التحميل...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.headerBar, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerSpacer} />
        <Text style={styles.headerBarTitle}>{category.ar}</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color="#f3c000" />
        </TouchableOpacity>
      </View>

      <View style={[styles.searchContainer]}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={20} color="#8a9bb0" />
          <TextInput
            style={styles.searchInput}
            placeholder={`ابحث في ${category.ar}...`}
            placeholderTextColor="#5a6a7a"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery !== "" && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={20} color="#8a9bb0" />
            </TouchableOpacity>
          )}
        </View>
        {isSearching && (
          <Text style={styles.searchResultText}>تم العثور على {filteredItems.length} نتيجة</Text>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        <Text style={styles.catigoreTitle}>اضغط على أي كلمة لعرض الجمل التوضيحية</Text>
        {itemsToDisplay.length === 0 && !loading ? (
          <View style={styles.noResultsContainer}>
            <Ionicons name="sad-outline" size={50} color="#8a9bb0" />
            <Text style={styles.noResultsText}>{isSearching ? "لا توجد نتائج" : "لا توجد كلمات"}</Text>
            <Text style={styles.noResultsSubtext}>{isSearching ? "جرب كلمة أخرى" : ""}</Text>
          </View>
        ) : (
          itemsToDisplay.map((item) => (
            <View
              key={item.id}
              style={[styles.itemCard, expandedId === item.id && styles.itemCardExpanded, { backgroundColor: getCardColor(item.id) }]}
            >
              <View style={[styles.cardAccent, { backgroundColor: memorizedItems[item.id] ? "#ff9500" : learnedItems[item.id] ? "#4caf50" : "#f3c000" }]} />
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => toggleExpand(item.id)}
                style={styles.itemMain}
              >
                <View style={styles.itemContent}>
                  <View style={styles.itemTextContainer}>
                    <Text style={styles.itemEnglish}>{item.word}</Text>
                    <Text style={styles.itemArabic}>{item.translation}</Text>
                  </View>
                  <View style={styles.iconsContainer}>
                    <TouchableOpacity
                      onPress={() => playItemAudio(item.word, item.id, "word")}
                      onLongPress={stopAudio}
                      activeOpacity={0.7}
                      style={styles.audioButton}
                    >
                      <Ionicons name={speakingId === item.id ? "volume-high" : "volume-medium"} size={22} color={speakingId === item.id ? "#ffd54f" : "#f3c000"} />
                    </TouchableOpacity>
                    <Ionicons name={expandedId === item.id ? "chevron-up" : "chevron-down"} size={20} color="#5a6a7a" />
                  </View>
                </View>
              </TouchableOpacity>

              {expandedId === item.id && (
                <View style={styles.sentencesContainer}>
                  <View style={styles.sentencesWrapper}>
                    <Text style={styles.sentencesTitle}>الجمل التوضيحية</Text>
                    {item.sentences?.map((sentence, idx) => {
                      const highlightedParts = highlightWordInSentence(sentence.english, item.word);
                      return (
                        <View key={idx} style={styles.sentenceCard}>
                          <View style={styles.sentenceNumber}>
                            <Text style={styles.sentenceNumberText}>{idx + 1}</Text>
                          </View>
                          <View style={styles.sentenceContent}>
                            <View style={styles.sentenceTextContainer}>
                              <Text style={styles.sentenceEnglish}>
                                {highlightedParts.map((part, partIdx) => (
                                  <Text key={partIdx} style={part.isHighlighted ? styles.highlightedText : styles.normalText}>{part.text}</Text>
                                ))}
                              </Text>
                              <TouchableOpacity
                                onPress={() => playItemAudio(sentence.english, `${item.id}_${idx}`, "sentence")}
                                onLongPress={stopAudio}
                                activeOpacity={0.7}
                                style={styles.sentenceAudioButton}
                              >
                                <Ionicons name={isSentenceSpeaking(item.id, idx) ? "volume-high" : "volume-medium"} size={18} color={isSentenceSpeaking(item.id, idx) ? "#ffd54f" : "#f3c000"} />
                              </TouchableOpacity>
                            </View>
                            <Text style={styles.sentenceArabic}>{sentence.arabic}</Text>
                          </View>
                        </View>
                      );
                    })}

                    {!areButtonsHidden(item.id) ? (
                      <View style={styles.buttonsContainer}>
                        <TouchableOpacity style={[styles.actionButton, styles.learnButton]} onPress={() => markAsLearned(item.id)} activeOpacity={0.8}>
                          <Ionicons name="checkmark-circle" size={18} color="#4caf50" />
                          <Text style={styles.learnButtonText}>تعلمتها</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.actionButton, styles.memorizeButton]} onPress={() => markAsMemorized(item.id)} activeOpacity={0.8}>
                          <Ionicons name="star" size={18} color="#ffd700" />
                          <Text style={styles.memorizeButtonText}>أعرفها</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.confirmationBadge}>
                        <Ionicons name={learnedItems[item.id] ? "checkmark-circle" : "star"} size={20} color={learnedItems[item.id] ? "#4caf50" : "#ffd700"} />
                        <Text style={styles.confirmationText}>
                          {learnedItems[item.id] && "تم تعلمها بنجاح"}
                          {memorizedItems[item.id] && "تم إتقانها بنجاح"}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              )}
            </View>
          ))
        )}

        {loading && !isSearching && (
          <View style={styles.loadingMore}>
            <ActivityIndicator size="large" color="#f3c000" />
            <Text style={styles.loadingText}>جاري تحميل المزيد...</Text>
          </View>
        )}
      </ScrollView>

      <QuizPopup
        visible={showQuizPopup}
        wordCount={popupWordCount}
        onQuiz={async () => { setShowQuizPopup(false); await savePendingQuiz("global"); router.push("/quiz"); }}
        onLater={() => { setShowQuizPopup(false); savePendingQuiz("global"); }}
      />
      <CategoryQuizPopup
        visible={showCatQuizPopup}
        categoryName={category?.ar || ""}
        onQuiz={async () => {
          setShowCatQuizPopup(false);
          await savePendingQuiz("category");
          router.push({ pathname: "/match_quiz", params: { type: category.key, catName: category.ar } });
        }}
        onLater={() => { setShowCatQuizPopup(false); savePendingQuiz("category"); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#202c39" },
  headerBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: "#2a3643" },
  headerSpacer: { width: 32 },
  backBtn: { padding: 4 },
  headerBarTitle: { fontSize: 18, fontWeight: "bold", color: "#f3c000", textAlign: "center" },
  searchContainer: { paddingHorizontal: 20, paddingBottom: 10, backgroundColor: "#202c39" },
  searchBar: { flexDirection: "row", alignItems: "center", backgroundColor: "#2a3643", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 5, gap: 8, marginTop: 10 },
  searchInput: { flex: 1, color: "#fff", fontSize: 15, textAlign: "right" },
  searchResultText: { fontSize: 12, color: "#8a9bb0", textAlign: "right", marginTop: 5, paddingHorizontal: 5 },
  noResultsContainer: { alignItems: "center", justifyContent: "center", paddingVertical: 50 },
  noResultsText: { fontSize: 18, color: "#f3c000", marginTop: 10 },
  noResultsSubtext: { fontSize: 14, color: "#8a9bb0", marginTop: 5 },
  loadingContainer: { flex: 1, backgroundColor: "#202c39", justifyContent: "center", alignItems: "center" },
  loadingText: { color: "#f3c000", fontSize: 16, marginTop: 5 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 20 },
  itemCard: { borderRadius: 14, marginBottom: 12, overflow: "hidden", flexDirection: "row", ...Platform.select({ ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4 }, android: { elevation: 3 } }) },
  itemCardExpanded: { shadowOpacity: 0.3, elevation: 5, flexDirection: "column" },
  cardAccent: { width: 4, borderTopLeftRadius: 14, borderBottomLeftRadius: 14 },
  itemMain: { flex: 1, padding: 16 },
  itemContent: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  itemTextContainer: { flex: 1, gap: 4 },
  itemEnglish: { fontSize: 18, fontWeight: "bold", color: "#fff" },
  itemArabic: { fontSize: 14, color: "#a0b0c0" },
  iconsContainer: { flexDirection: "row", alignItems: "center", gap: 6 },
  audioButton: { padding: 6 },
  sentencesContainer: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)" },
  sentencesWrapper: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 12 },
  sentencesTitle: { fontSize: 13, fontWeight: "bold", color: "#f3c000", marginBottom: 10, textAlign: "right", letterSpacing: 0.5 },
  sentenceCard: { flexDirection: "row", backgroundColor: "rgba(0,0,0,0.3)", borderRadius: 12, padding: 12, marginBottom: 10, gap: 12 },
  sentenceNumber: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#f3c000", justifyContent: "center", alignItems: "center", flexShrink: 0 },
  sentenceNumberText: { color: "#202c39", fontWeight: "bold", fontSize: 14 },
  sentenceContent: { flex: 1 },
  sentenceTextContainer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap" },
  sentenceEnglish: { fontSize: 14, flex: 1, lineHeight: 20 },
  normalText: { color: "#fff" },
  highlightedText: { color: "#f3c000", fontWeight: "bold" },
  sentenceAudioButton: { padding: 4, marginLeft: 8 },
  sentenceArabic: { fontSize: 13, color: "#c0c0c0", textAlign: "right" },
  buttonsContainer: { flexDirection: "row", justifyContent: "center", gap: 12, marginTop: 12 },
  actionButton: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1 },
  learnButton: { backgroundColor: "rgba(76,175,80,0.12)", borderColor: "#4caf50" },
  learnButtonText: { color: "#4caf50", fontSize: 13, fontWeight: "bold" },
  memorizeButton: { backgroundColor: "rgba(255,215,0,0.12)", borderColor: "#ffd700" },
  memorizeButtonText: { color: "#ffd700", fontSize: 13, fontWeight: "bold" },
  confirmationBadge: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: "rgba(0,0,0,0.35)", borderRadius: 20, alignSelf: "center" },
  confirmationText: { color: "#ccc", fontSize: 12, fontWeight: "500" },
  loadingMore: { padding: 20, alignItems: "center", gap: 10 },
  catigoreTitle: { fontSize: 16, fontWeight: "bold", color: "#f3c000", textAlign: 'right', paddingVertical: 10 },
});
