import { useState, useEffect, useRef, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { getGlobalTheme, subscribeTheme } from "../theme/ThemeContext";

export function useScreenTheme() {
  const [theme, setTheme] = useState(getGlobalTheme);
  const isFocusedRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      setTheme(getGlobalTheme());
      const unsub = subscribeTheme((snapshot) => {
        if (isFocusedRef.current) {
          setTheme(snapshot);
        }
      });
      return () => {
        isFocusedRef.current = false;
        unsub();
      };
    }, []),
  );

  return theme;
}
