import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Pressable
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from 'expo-router';
import { useScreenTheme } from "../src/hooks/useScreenTheme";
import { trackScreen } from "../src/analytics";
import { useMemo, useEffect } from "react";
export default function adjectives() {
  const insets = useSafeAreaInsets();
 const router = useRouter();
 const { colors } = useScreenTheme();
 const styles = useMemo(() => createStyles(colors), [colors]);
 useEffect(() => { trackScreen("adjectives"); }, []);
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* صورة صغيرة (أيقونة أو رسمة) */}
      <Image
        source={require("../assets/images/Designer.png")}
        style={styles.image}
        resizeMode="contain"
      />

      {/* عنوان "مرحباً" كبير */}
      <Text style={styles.title}><Text style={{color: colors.accent}}>أهلاً بك</Text> adjectives </Text>

      {/* النص الترحيبي البسيط */}
      <Text style={styles.subtitle}>
          أنت <Text style={{color: colors.accent, fontWeight:"bold"}}>الآن</Text> على بعد كلمات قليلة من تحسين لغتك.
           
           كل كلمة تتعلمها تقرّبك أكثر للطلاقة.
            جهّز نفسك لرحلة ممتعة مع الكلمات.
           
             تعلم الإنجليزية بطريقة سهلة وسريعة.
      </Text>

      {/* الزر الأخضر */}
      <TouchableOpacity onPress={() => router.push('/home')}>
        <Text  style={styles.buttonText}>ابدأ الآن</Text>
      </TouchableOpacity>
         {/* <Pressable onPress={() => router.push('/')}>
        <Text style={{ color: 'black', fontSize: 16 }}>Home</Text>
      </Pressable> */}
    </View>
  );
}

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingBottom:100,
  },
  image: {
    width: 200,
    height: 200,
    marginBottom: 30,
  },
  title: {
    fontSize: 25,
    fontWeight: "bold",
    color: colors.textPrimary,
    marginBottom: 15,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    color: colors.textParagraph,
    textAlign: "center",
    // lineHeight: 28,
    marginBottom: 40,
  },
buttonText: {
  width: 250,
  backgroundColor: colors.accent,
  paddingVertical: 14,
  paddingHorizontal: 40,
  borderRadius: 10,
  
  // ✅ تعديل الظل ليصبح واضحاً وحاداً
  shadowColor: "#000000",        // استخدم أسود أو لون غامق بدل لون الزر
  shadowOffset: { width: 4, height: 4 },  // إزاحة أكبر
  shadowOpacity: 0.5,            // خفض العتامة قليلاً لتجنب التشبع
  shadowRadius: 4,               // قلل نصف القطر ليصبح الظل حاداً
elevation: 2,                   // للأندرويد (قيمة أعلى = ظل أوضح)
  
  color: colors.background,
  fontSize: 18,
  fontWeight: "bold",
  textAlign: 'center',
}

});
