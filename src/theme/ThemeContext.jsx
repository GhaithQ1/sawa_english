import { createContext, useContext, useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { darkTheme, lightTheme } from "./colors";

const ThemeContext = createContext(null);
const ToggleThemeContext = createContext(null);

const THEME_KEY = "@theme_mode";

let globalColors = darkTheme;
let globalIsDark = true;
const globalListeners = new Set();

function getGlobalTheme() {
  return { colors: globalColors, isDark: globalIsDark };
}

function notifyGlobalListeners() {
  const snapshot = getGlobalTheme();
  globalListeners.forEach((fn) => fn(snapshot));
}

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(true);
  const userToggled = useRef(false);

  useLayoutEffect(() => {
    globalIsDark = isDark;
    globalColors = isDark ? darkTheme : lightTheme;
    notifyGlobalListeners();
  }, [isDark]);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(THEME_KEY);
        if (saved !== null && !userToggled.current) {
          setIsDark(saved === "dark");
        }
      } catch (e) {}
    })();
  }, []);

  useEffect(() => {
    if (userToggled.current) {
      AsyncStorage.setItem(THEME_KEY, isDark ? "dark" : "light").catch(() => {});
    }
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    userToggled.current = true;
    setIsDark((prev) => !prev);
  }, []);

  const theme = useMemo(() => isDark ? darkTheme : lightTheme, [isDark]);

  const value = useMemo(
    () => ({ theme, colors: theme, isDark, toggleTheme }),
    [theme, isDark, toggleTheme],
  );

  return (
    <ToggleThemeContext.Provider value={toggleTheme}>
      <ThemeContext.Provider value={value}>
        {children}
      </ThemeContext.Provider>
    </ToggleThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

export function useToggleTheme() {
  const fn = useContext(ToggleThemeContext);
  if (!fn) throw new Error("useToggleTheme must be used within ThemeProvider");
  return fn;
}

export function subscribeTheme(cb) {
  globalListeners.add(cb);
  return () => globalListeners.delete(cb);
}

export { getGlobalTheme };
