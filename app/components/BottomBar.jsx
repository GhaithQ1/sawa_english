import { View, Text, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, usePathname } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/theme/ThemeContext";
import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getDueCount } from "../../src/spacedRepetition";

export default function BottomBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { colors } = useTheme();
  const [reviewBadge, setReviewBadge] = useState(0);

  const loadBadge = async () => {
    try {
      const saved = await AsyncStorage.getItem("@selected_level");
      const level = saved || "A1";
      const count = await getDueCount(level);
      setReviewBadge(count);
    } catch {}
  };

  useEffect(() => {
    loadBadge();
    const interval = setInterval(loadBadge, 30000);
    return () => clearInterval(interval);
  }, []);

  const buttons = [
    {
      key: "home",
      label: "الرئيسية",
      icon: "home-outline",
      activeIcon: "home",
      route: "/home",
    },
    // {
    //   key: "review",
    //   label: "المراجعة",
    //   icon: "refresh-outline",
    //   activeIcon: "refresh",
    //   route: "/review",
    //   badge: reviewBadge,
    // },
    {
      key: "stats",
      label: "الملف الشخصي",
      icon: "bar-chart-outline",
      activeIcon: "bar-chart",
      route: "/stats",
    },
  ];

  return (
    <View style={{ paddingHorizontal: 10, paddingBottom: Math.max(insets.bottom, 12), backgroundColor: colors.background }}>
      <View style={{
        flexDirection: "row",
        backgroundColor: colors.card,
        borderRadius: 20,
        paddingVertical: 6,
        borderWidth: 1,
        borderColor: colors.border,
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 2,
      }}>
        {buttons.map((btn) => {
          const active = pathname === btn.route;
          return (
            <TouchableOpacity
              key={btn.key}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                paddingVertical: 6,
                position: "relative",
              }}
              onPress={() => router.push(btn.route)}
              activeOpacity={0.6}
            >
              <Ionicons
                name={active ? btn.activeIcon : btn.icon}
                size={20}
                color={active ? colors.accent : colors.iconInactive}
              />
              {btn.badge > 0 && (
                <View style={{
                  position: "absolute",
                  top: -2,
                  right: "30%",
                  backgroundColor: "#FF5252",
                  borderRadius: 8,
                  minWidth: 16,
                  height: 16,
                  justifyContent: "center",
                  alignItems: "center",
                  paddingHorizontal: 4,
                }}>
                  <Text style={{ fontSize: 9, fontWeight: "bold", color: "#fff" }}>
                    {btn.badge > 99 ? "99+" : btn.badge}
                  </Text>
                </View>
              )}
              <Text style={{
                fontSize: 10,
                color: active ? colors.accent : colors.iconInactive,
                fontWeight: active ? "bold" : "normal",
              }}>
                {btn.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
