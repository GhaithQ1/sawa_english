import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function QuizPopup({ visible, wordCount, onQuiz, onLater }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.popup}>
          <View style={styles.iconContainer}>
            <Ionicons name="trophy" size={60} color="#ffd700" />
          </View>
          <Text style={styles.title}>تهانينا!</Text>
          <Text style={styles.message}>
            لقد تعلمت {wordCount} كلمة!{"\n"}اختبر نفسك في آخر 10 كلمات
          </Text>
          <Text style={styles.subMessage}>اكتشف مدى تقدمك في آخر الكلمات</Text>
          <View style={styles.buttonsContainer}>
            <TouchableOpacity style={styles.primaryButton} onPress={onQuiz}>
              <Ionicons name="school" size={20} color="#202c39" />
              <Text style={styles.primaryButtonText}>اختبر نفسي</Text>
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

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
  },
  popup: {
    backgroundColor: "#2a3643",
    borderRadius: 24,
    paddingVertical: 35,
    paddingHorizontal: 30,
    alignItems: "center",
    width: "100%",
    maxWidth: 340,
    borderWidth: 1.5,
    borderColor: "#f3c000",
  },
  iconContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "rgba(255, 215, 0, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 10,
  },
  message: {
    fontSize: 16,
    color: "#f3c000",
    textAlign: "center",
    lineHeight: 24,
    fontWeight: "bold",
    marginBottom: 8,
  },
  subMessage: {
    fontSize: 13,
    color: "#c0c0c0",
    textAlign: "center",
    marginBottom: 25,
  },
  buttonsContainer: {
    width: "100%",
    gap: 12,
  },
  primaryButton: {
    flexDirection: "row",
    backgroundColor: "#f3c000",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#202c39",
  },
  secondaryButton: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#3a4655",
  },
  secondaryButtonText: {
    fontSize: 15,
    color: "#8a9bb0",
    fontWeight: "500",
  },
});
