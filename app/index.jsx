
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  I18nManager,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from 'expo-router';
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState, useEffect } from "react";
export default function Index() {
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      const level = await AsyncStorage.getItem("@selected_level");
      if (level) router.replace('/home');
      else setChecking(false);
    })();
  }, []);

  if (checking) return null;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.centered}>
        <View style={styles.imageWrapper}>
          <Image
            source={require("../assets/images/Designer.png")}
            style={styles.image}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.badge}>تعلّم الإنجليزية</Text>

        <Text style={styles.title}>
          <Text style={styles.titleAccent}>أهلاً بك</Text>
          {"\n"}في رحلتك للطلاقة
        </Text>

        <Text style={styles.subtitle}>
          كل كلمة تتعلمها تقرّبك أكثر. جهّز نفسك لرحلة ممتعة مع الكلمات.
        </Text>

        <TouchableOpacity activeOpacity={0.85} onPress={() => router.push('/plan')}>
          <LinearGradient
            colors={["#f3c000", "#dba500"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>ابدأ الآن</Text>
            <Ionicons name="arrow-forward" size={20} color="#202c39" />
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.features}>
          <View style={styles.featureItem}>
            <Ionicons name="book-outline" size={18} color="#f3c000" />
            <Text style={styles.featureText}>آلاف الكلمات</Text>
          </View>
          <View style={styles.featureDivider} />
          <View style={styles.featureItem}>
            <Ionicons name="flash-outline" size={18} color="#f3c000" />
            <Text style={styles.featureText}>اختبارات تفاعلية</Text>
          </View>
          <View style={styles.featureDivider} />
          <View style={styles.featureItem}>
            <Ionicons name="stats-chart-outline" size={18} color="#f3c000" />
            <Text style={styles.featureText}>تتبّع التقدّم</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#202c39",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  imageWrapper: {
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 2.5,
    borderColor: "rgba(243,192,0,0.25)",
    backgroundColor: "rgba(243,192,0,0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  image: {
    width: 140,
    height: 140,
  },
  badge: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#f3c000",
    backgroundColor: "rgba(243,192,0,0.12)",
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 16,
    overflow: "hidden",
    letterSpacing: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 12,
    lineHeight: 38,
  },
  titleAccent: {
    color: "#f3c000",
  },
  subtitle: {
    fontSize: 14,
    color: "#b0b8c4",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 36,
    paddingHorizontal: 10,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: 220,
    paddingVertical: 15,
    borderRadius: 14,
    shadowColor: "#f3c000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  buttonText: {
    color: "#202c39",
    fontSize: 17,
    fontWeight: "bold",
  },
  features: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 40,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
  },
  featureDivider: {
    width: 1,
    height: 18,
    backgroundColor: "rgba(243,192,0,0.2)",
  },
  featureText: {
    fontSize: 12,
    color: "#8a9bb0",
    fontWeight: "500",
  },
});
