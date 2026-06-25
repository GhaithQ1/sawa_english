import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from 'expo-router';
import { useState, useCallback, useMemo } from "react";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from "../../src/theme/ThemeContext";

const STORAGE_KEYS = {
  LEARNED_VERBS: '@learned_verbs',
  MEMORIZED_VERBS: '@memorized_verbs',
  LEARNED_ADJECTIVES: '@learned_adjectives',
  MEMORIZED_ADJECTIVES: '@memorized_adjectives',
  LEARNED_FRUITS: '@learned_fruits',
  MEMORIZED_FRUITS: '@memorized_fruits',
  LEARNED_VEGETABLES: '@learned_vegetables',
  MEMORIZED_VEGETABLES: '@memorized_vegetables',
  LEARNED_ANIMALS: '@learned_animals',
  MEMORIZED_ANIMALS: '@memorized_animals',
  LEARNED_FAMILY: '@learned_family',
  MEMORIZED_FAMILY: '@memorized_family',
  LEARNED_COLORS: '@learned_colors',
  MEMORIZED_COLORS: '@memorized_colors',
  LEARNED_NUMBERS: '@learned_numbers',
  MEMORIZED_NUMBERS: '@memorized_numbers',
  LEARNED_DAYS: '@learned_days',
  MEMORIZED_DAYS: '@memorized_days',
  LEARNED_MONTHS: '@learned_months',
  MEMORIZED_MONTHS: '@memorized_months',
  LEARNED_PROFESSIONS: '@learned_professions',
  MEMORIZED_PROFESSIONS: '@memorized_professions',
  LEARNED_CLOTHES: '@learned_clothes',
  MEMORIZED_CLOTHES: '@memorized_clothes',
  LEARNED_TRANSPORTATION: '@learned_transportation',
  MEMORIZED_TRANSPORTATION: '@memorized_transportation',
  LEARNED_PLACES: '@learned_places',
  MEMORIZED_PLACES: '@memorized_places',
  LEARNED_HOUSEHOLD: '@learned_household',
  MEMORIZED_HOUSEHOLD: '@memorized_household',
  LEARNED_EMOTIONS: '@learned_emotions',
  MEMORIZED_EMOTIONS: '@memorized_emotions',
  LEARNED_WEATHER: '@learned_weather',
  MEMORIZED_WEATHER: '@memorized_weather',
  LEARNED_TIME: '@learned_time',
  MEMORIZED_TIME: '@memorized_time',
  LEARNED_DIRECTIONS: '@learned_directions',
  MEMORIZED_DIRECTIONS: '@memorized_directions',
  LEARNED_DAILY_ROUTINES: '@learned_daily_routines',
  MEMORIZED_DAILY_ROUTINES: '@memorized_daily_routines',
};

export default function Header() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [userPlan, setUserPlan] = useState(null);
  const [totalLearned, setTotalLearned] = useState(0);
  const [totalMemorized, setTotalMemorized] = useState(0);
  const [totalAllWords, setTotalAllWords] = useState(0);

  const loadUserPlan = async () => {
    try {
      const planString = await AsyncStorage.getItem('userPlan');
      if (planString) {
        const plan = JSON.parse(planString);
        setUserPlan(plan);
      }
    } catch (error) {
      console.error('خطأ في تحميل الخطة:', error);
    }
  };

  const loadAllStats = async () => {
    try {
      let learnedCount = 0;
      let memorizedCount = 0;

      for (const [key, storageKey] of Object.entries(STORAGE_KEYS)) {
        const data = await AsyncStorage.getItem(storageKey);
        if (data) {
          const parsedData = JSON.parse(data);
          if (key.startsWith('LEARNED')) {
            learnedCount += Object.keys(parsedData).length;
          } else if (key.startsWith('MEMORIZED')) {
            memorizedCount += Object.keys(parsedData).length;
          }
        }
      }

      setTotalLearned(learnedCount);
      setTotalMemorized(memorizedCount);

      let allWordsSet = new Set();
      for (const [key, storageKey] of Object.entries(STORAGE_KEYS)) {
        const data = await AsyncStorage.getItem(storageKey);
        if (data) {
          const parsedData = JSON.parse(data);
          Object.keys(parsedData).forEach(id => {
            allWordsSet.add(`${key}_${id}`);
          });
        }
      }
      setTotalAllWords(allWordsSet.size);
    } catch (error) {
      console.error('خطأ في تحميل الإحصائيات:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      console.log("Header: useFocusEffect - جاري تحديث الإحصائيات");
      loadUserPlan();
      loadAllStats();
    }, [])
  );

  const getProgressPercentage = () => {
    if (!userPlan || userPlan.wordsPerDay === 0) return 0;
    const percentage = (totalLearned / userPlan.wordsPerDay) * 100;
    return Math.min(percentage, 100);
  };

  return (
    <View style={[styles.wrapper, { paddingTop: insets.top }]}>
      <View style={styles.container}>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{totalLearned}</Text>
            <Text style={styles.statLabel}>تعلمت</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{totalMemorized}</Text>
            <Text style={styles.statLabel}>حفظت</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{totalAllWords}</Text>
            <Text style={styles.statLabel}>المجموع</Text>
          </View>
        </View>

        {userPlan && (
          <View style={styles.planSection}>
            <View style={styles.fractionRow}>
              <Text style={styles.fractionText}>
                {totalLearned} / {userPlan.wordsPerDay}
              </Text>
            </View>
            <View style={styles.progressBarContainer}>
              <View 
                style={[
                  styles.progressBar, 
                  { width: `${getProgressPercentage()}%` }
                ]} 
              />
            </View>
          </View>
        )}

        <View style={styles.placeholderLine}>
          <Text style={styles.placeholderText}>_________</Text>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  wrapper: {
    backgroundColor: colors.background,
  },
  container: {
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  statsRow: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    justifyContent: "space-around",
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: "bold",
    color: colors.accent,
  },
  statLabel: {
    fontSize: 10,
    color: colors.textTertiary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    backgroundColor: colors.border,
  },
  planSection: {
    marginBottom: 4,
  },
  fractionRow: {
    alignItems: "center",
    marginBottom: 4,
  },
  fractionText: {
    color: colors.success,
    fontSize: 12,
    fontWeight: "bold",
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  placeholderLine: {
    alignItems: "center",
    marginTop: 4,
  },
  placeholderText: {
    fontSize: 8,
    color: colors.border,
    letterSpacing: 1,
  },
});
