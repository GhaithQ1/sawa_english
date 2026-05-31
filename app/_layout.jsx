// app/_layout.jsx
import { Stack, usePathname } from 'expo-router';
import { View, Platform } from 'react-native';
import { StatusBar } from 'react-native';
import Header from './components/Header';
import BottomBar from './components/BottomBar';

export default function RootLayout() {
  const pathname = usePathname();
const hideHeaderOnPages = ['/'];
const hideBar = hideHeaderOnPages.includes(pathname) || pathname === '/quiz' || pathname === '/match_quiz';
  
  return (
    <View style={{ flex: 1 }}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#202c39"
        translucent={Platform.OS === 'android' ? false : true}
      />
      <View style={{ flex: 1, paddingBottom: 60, backgroundColor: "#202c39" }}>
       <Stack screenOptions={{ animation: "fade" }}>
          <Stack.Screen 
            name="index" 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="plan" 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="home" 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="vocabulary_details" 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="quiz" 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="stats" 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="category_detail" 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="match_quiz" 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="quizzes" 
            options={{ headerShown: false }}
          />
        </Stack>
      </View>
      {!hideBar && <BottomBar />}
    </View>
  );
}
