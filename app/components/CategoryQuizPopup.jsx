import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useMemo } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/theme/ThemeContext";

export default function CategoryQuizPopup({ visible, categoryName, onQuiz, onLater }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.popup}>
          <View style={styles.iconContainer}>
            <Ionicons name="git-compare-outline" size={60} color={colors.accent} />
          </View>
          <Text style={styles.title}>تهانينا!</Text>
          <Text style={styles.message}>
            تعلمت 6 كلمات من "{categoryName}"!{"\n"}جرب اختبار التوصيل؟
          </Text>
          <Text style={styles.subMessage}>وصل الكلمة بترجمتها الصح</Text>
          <View style={styles.buttonsContainer}>
            <TouchableOpacity style={styles.primaryButton} onPress={onQuiz}>
              <Ionicons name="swap-horizontal" size={20} color={colors.textOnAccent} />
              <Text style={styles.primaryButtonText}>اختبار التوصيل</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={onLater}>
              <Text style={styles.secondaryButtonText}>لاحقاً</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
  },
  popup: {
    backgroundColor: colors.card,
    borderRadius: 24,
    paddingVertical: 35,
    paddingHorizontal: 30,
    alignItems: "center",
    width: "100%",
    maxWidth: 340,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  iconContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: colors.accent + "26",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: colors.textPrimary,
    marginBottom: 10,
  },
  message: {
    fontSize: 16,
    color: colors.accent,
    textAlign: "center",
    lineHeight: 24,
    fontWeight: "bold",
    marginBottom: 8,
  },
  subMessage: {
    fontSize: 13,
    color: colors.textTertiary,
    textAlign: "center",
    marginBottom: 25,
  },
  buttonsContainer: {
    width: "100%",
    gap: 12,
  },
  primaryButton: {
    flexDirection: "row",
    backgroundColor: colors.accent,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: colors.textOnAccent,
  },
  secondaryButton: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  secondaryButtonText: {
    fontSize: 15,
    color: colors.textSecondary,
    fontWeight: "500",
  },
});
