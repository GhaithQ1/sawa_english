import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLevelConfig, getTotalWordCount } from "../data/levelData";
import { useMemo, useEffect } from "react";
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackScreen } from "../src/analytics";

const LEVELS = ["A1", "A2", "A3", "A4"];

const LEVEL_ICONS = {
  A1: "leaf-outline",
  A2: "rocket-outline",
  A3: "trophy-outline",
  A4: "diamond-outline",
};

export default function PlanScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useScreenTheme();
  useEffect(() => { trackScreen("plan"); }, []);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const LEVEL_COLORS = {
    A1: colors.success,
    A2: colors.accent,
    A3: colors.orange,
    A4: colors.purple,
  };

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
          <Ionicons name="school-outline" size={48} color={colors.accent} />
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
                  { borderColor: config.disabled ? colors.card : color },
                  config.disabled && styles.cardDisabled,
                ]}
                onPress={() => handleSelectLevel(level)}
                activeOpacity={config.disabled ? 1 : 0.7}
              >
                <View style={[styles.cardIconWrap, { backgroundColor: config.disabled ? colors.progressTrack : color + "20" }]}>
                  <Ionicons
                    name={config.disabled ? "lock-closed" : icon}
                    size={32}
                    color={config.disabled ? colors.border : color}
                  />
                </View>

                <View style={styles.cardInfo}>
                  <View style={styles.cardTitleRow}>
                    <Text style={[styles.cardLevel, { color: config.disabled ? colors.border : color }]}>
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

const createStyles = (colors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingHorizontal: 10, paddingBottom: 40 },
  headerContainer: { alignItems: "center", marginTop: 20, marginBottom: 30 },
  mainTitle: { fontSize: 28, fontWeight: "bold", color: colors.accent, marginTop: 12 },
  mainSubtitle: { fontSize: 14, color: colors.textSecondary, textAlign: "center", marginTop: 8, lineHeight: 22 },
  cardsContainer: { gap: 16 },
  card: {
    flexDirection: "row", alignItems: "center", backgroundColor: colors.card,
    borderRadius: 12, padding: 18, borderWidth: 1.5, gap: 16,
    shadowColor: colors.shadow, shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.4, shadowRadius: 4, elevation: 3,
  },
  cardDisabled: { opacity: 0.6 },
  cardIconWrap: { width: 60, height: 60, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  cardInfo: { flex: 1, gap: 4 },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardLevel: { fontSize: 22, fontWeight: "bold" },
  comingSoonBadge: {
    backgroundColor: colors.progressTrack, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2,
  },
  comingSoonText: { fontSize: 10, color: colors.textSecondary, fontWeight: "bold" },
  cardTitle: { fontSize: 14, color: colors.textPrimary, fontWeight: "500" },
  cardWords: { fontSize: 12, color: colors.textSecondary },
  textDisabled: { color: colors.border },
});
