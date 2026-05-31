import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, usePathname } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function BottomBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  const buttons = [
    {
      key: "home",
      label: "الرئيسية",
      icon: "home-outline",
      activeIcon: "home",
      route: "/home",
    },
    {
      key: "quizzes",
      label: "الاختبارات",
      icon: "school-outline",
      activeIcon: "school",
      route: "/quizzes",
    },
    {
      key: "stats",
      label: "الملف الشخصي",
      icon: "bar-chart-outline",
      activeIcon: "bar-chart",
      route: "/stats",
    },
  ];

  return (
    <View style={styles.wrapper}>
      <View style={[styles.bar, { marginBottom: Math.max(insets.bottom, 12) }]}>
        {buttons.map((btn) => {
          const active = pathname === btn.route;
          return (
            <TouchableOpacity
              key={btn.key}
              style={styles.btn}
              onPress={() => router.push(btn.route)}
              activeOpacity={0.6}
            >
              <Ionicons
                name={active ? btn.activeIcon : btn.icon}
                size={20}
                color={active ? "#f3c000" : "#6a7a8a"}
              />
              <Text
                style={[styles.label, active && styles.labelActive]}
              >
                {btn.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  bar: {
    flexDirection: "row",
    backgroundColor: "#2a3643",
    borderRadius: 20,
    marginHorizontal: 20,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#3a4655",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 2,
  },
  btn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    paddingVertical: 6,
  },
  label: {
    fontSize: 10,
    color: "#6a7a8a",
  },
  labelActive: {
    color: "#f3c000",
    fontWeight: "bold",
  },
});
