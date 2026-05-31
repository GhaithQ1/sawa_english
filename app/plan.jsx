import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLevelConfig, getTotalWordCount } from "../data/levelData";

const LEVELS = ["A1", "A2", "A3", "A4"];

const LEVEL_ICONS = {
  A1: "leaf-outline",
  A2: "rocket-outline",
  A3: "trophy-outline",
  A4: "diamond-outline",
};

const LEVEL_COLORS = {
  A1: "#4CAF50",
  A2: "#f3c000",
  A3: "#FF9800",
  A4: "#9C27B0",
};

export default function PlanScreen() {
  const insets = useSafeAreaInsets();

  const handleSelectLevel = async (level) => {
    const config = getLevelConfig(level);
    if (config.disabled) return;
    await AsyncStorage.setItem("@selected_level", level);
    router.replace("/home");
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerContainer}>
          <Ionicons name="school-outline" size={48} color="#f3c000" />
          <Text style={styles.mainTitle}>اختر مستواك</Text>
          <Text style={styles.mainSubtitle}>حدد مستواك لتبدأ رحلة تعلم الإنجليزية</Text>
        </View>

        <View style={styles.cardsContainer}>
          {LEVELS.map((level) => {
            const config = getLevelConfig(level);
            const wordCount = getTotalWordCount(level);
            const color = LEVEL_COLORS[level];
            const icon = LEVEL_ICONS[level];

            return (
              <TouchableOpacity
                key={level}
                style={[
                  styles.card,
                  { borderColor: config.disabled ? "#2a3643" : color },
                  config.disabled && styles.cardDisabled,
                ]}
                onPress={() => handleSelectLevel(level)}
                activeOpacity={config.disabled ? 1 : 0.7}
              >
                <View style={[styles.cardIconWrap, { backgroundColor: config.disabled ? "#1a1f2e" : color + "20" }]}>
                  <Ionicons
                    name={config.disabled ? "lock-closed" : icon}
                    size={32}
                    color={config.disabled ? "#3a4655" : color}
                  />
                </View>

                <View style={styles.cardInfo}>
                  <View style={styles.cardTitleRow}>
                    <Text style={[styles.cardLevel, { color: config.disabled ? "#3a4655" : color }]}>
                      {level}
                    </Text>
                    {config.disabled && (
                      <View style={styles.comingSoonBadge}>
                        <Text style={styles.comingSoonText}>قريباً</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.cardTitle, config.disabled && styles.textDisabled]}>
                    {config.title}
                  </Text>
                  <Text style={[styles.cardWords, config.disabled && styles.textDisabled]}>
                    {wordCount} كلمة
                  </Text>
                </View>

                {!config.disabled && (
                  <Ionicons name="arrow-forward" size={22} color={color} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#202c39" },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  headerContainer: { alignItems: "center", marginTop: 20, marginBottom: 30 },
  mainTitle: { fontSize: 28, fontWeight: "bold", color: "#f3c000", marginTop: 12 },
  mainSubtitle: { fontSize: 14, color: "#8a9bb0", textAlign: "center", marginTop: 8, lineHeight: 22 },
  cardsContainer: { gap: 16 },
  card: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#2a3643",
    borderRadius: 16, padding: 18, borderWidth: 1.5, gap: 16,
    shadowColor: "#000", shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.4, shadowRadius: 4, elevation: 3,
  },
  cardDisabled: { opacity: 0.6 },
  cardIconWrap: { width: 60, height: 60, borderRadius: 16, justifyContent: "center", alignItems: "center" },
  cardInfo: { flex: 1, gap: 4 },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardLevel: { fontSize: 22, fontWeight: "bold" },
  comingSoonBadge: {
    backgroundColor: "#1a1f2e", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2,
  },
  comingSoonText: { fontSize: 10, color: "#8a9bb0", fontWeight: "bold" },
  cardTitle: { fontSize: 14, color: "#fff", fontWeight: "500" },
  cardWords: { fontSize: 12, color: "#8a9bb0" },
  textDisabled: { color: "#3a4655" },
});
