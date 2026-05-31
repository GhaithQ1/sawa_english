import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useState, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLevelConfig, getCategoryData } from "../data/levelData";
export default function PhrasesScreen() {
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [level, setLevel] = useState("A1");
  const [config, setConfig] = useState(null);

  const getCurrentLevel = async () => {
    const saved = await AsyncStorage.getItem("@selected_level");
    return saved || "A1";
  };

  const loadAllStats = async () => {
    try {
      setLoading(true);
      const currentLevel = await getCurrentLevel();
      setLevel(currentLevel);
      const cfg = getLevelConfig(currentLevel);
      setConfig(cfg);

      const statsData = {};
      for (const cat of cfg.categories) {
        const learnedKey = `@${currentLevel}_learned_${cat.key}`;
        const memorizedKey = `@${currentLevel}_memorized_${cat.key}`;
        const catData = getCategoryData(currentLevel, cat.key);
        const total = catData.length;

        const learnedData = await AsyncStorage.getItem(learnedKey);
        const memorizedData = await AsyncStorage.getItem(memorizedKey);
        const learnedCount = learnedData ? Object.keys(JSON.parse(learnedData)).length : 0;
        const memorizedCount = memorizedData ? Object.keys(JSON.parse(memorizedData)).length : 0;

        statsData[cat.key] = {
          learned: learnedCount,
          memorized: memorizedCount,
          total,
          learnedPercent: total > 0 ? (learnedCount / total) * 100 : 0,
          memorizedPercent: total > 0 ? (memorizedCount / total) * 100 : 0,
        };
      }
      setStats(statsData);
      setLoading(false);
    } catch (error) {
      console.error("خطأ في تحميل الإحصائيات:", error);
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadAllStats();
    }, [])
  );

  const handleCategoryPress = (category) => {
    router.push({
      pathname: "vocabulary_details",
      params: { type: category.key, title: category.ar, level },
    });
  };

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={styles.contentContainer}
    >
      <View style={styles.headerContainer}>
        <Text style={styles.pageTitle}>{config ? `مستوى ${config.name} - ${config.title}` : "تصنيفات اللغة الإنجليزية"}</Text>
      </View>

      {config && (
        <View style={styles.cardsContainer}>
          {config.categories.map((category) => {
            const categoryStats = stats[category.key] || {
              learned: 0, memorized: 0, total: 0,
              learnedPercent: 0, memorizedPercent: 0,
            };
            const learnedPercent = Math.round(categoryStats.learnedPercent);
            const memorizedPercent = Math.round(categoryStats.memorizedPercent);

            return (
              <TouchableOpacity
                key={category.key}
                style={styles.card}
                onPress={() => handleCategoryPress(category)}
                activeOpacity={0.7}
              >
                <View style={styles.cardContent}>
                  <Ionicons name={category.icon} size={40} color="#8a9bb0" />
                  <View style={styles.textContainer}>
                    <Text style={styles.englishText}>{category.en}</Text>
                    <Text style={styles.arabicText}>{category.ar}</Text>
                  </View>
                  <Ionicons name="chevron-forward-outline" size={24} color="#8a9bb0" style={styles.arrowIcon} />
                </View>

                <View style={styles.progressMine}>
                  <View style={styles.progressSection}>
                    <View style={styles.progressHeader}>
                      <Text style={styles.progressLabel}>تعلمتها</Text>
                      <Text style={styles.progressValue}>{learnedPercent}%</Text>
                    </View>
                    <View style={styles.progressBarContainer}>
                      <View style={[styles.progressBar, { width: `${learnedPercent}%`, backgroundColor: "#4CAF50" }]} />
                    </View>
                  </View>

                  <View style={styles.progressSection}>
                    <View style={styles.progressHeader}>
                      <Text style={styles.progressLabel}>اعرفها</Text>
                      <Text style={styles.progressValue}>{memorizedPercent}%</Text>
                    </View>
                    <View style={styles.progressBarContainer}>
                      <View style={[styles.progressBar, { width: `${memorizedPercent}%`, backgroundColor: "#ffd700" }]} />
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#202c39" },
  contentContainer: { paddingHorizontal: 20},
  headerContainer: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 20, marginBottom: 25 },
  pageTitle: { fontSize: 24, fontWeight: "bold", color: "#f3c000", textAlign: "center" },
  cardsContainer: { flexDirection: "column", gap: 15, marginBottom: 30 },
  card: {
    backgroundColor: "#2a3643", borderRadius: 16, padding: 18, borderWidth: 1.5, borderColor: "transparent",
    width: "100%",
    shadowColor: "#000000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, elevation: 2,
  },
  cardContent: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 12 },
  textContainer: { flex: 1 },
  arabicText: { fontSize: 14, color: "#c0c0c0", textAlign: "left" },
  englishText: { fontSize: 16, fontWeight: "bold", color: "#fff", textAlign: "left", marginBottom: 4 },
  arrowIcon: { marginLeft: 8 },
  progressSection: { marginTop: 8, flex: 1 },
  progressHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  progressLabel: { fontSize: 11, color: "#c0c0c0", paddingLeft: 5 },
  progressValue: { fontSize: 11, color: "#f3c000", fontWeight: "bold" },
  progressBarContainer: { height: 4, backgroundColor: "#1a1f2e", borderRadius: 2, overflow: "hidden" },
  progressBar: { height: "100%", borderRadius: 2 },
  progressMine: { flexDirection: "row", gap: 20 },
});
