/**
 * _layout.tsx (ildiz) — ilova skeleti.
 *   StoreProvider — yagona holat (xotira ko'chirilgandan keyin yuklanadi).
 *   Ildiz View har teginishda markActive() — faol vaqt (XP, streak) shundan hisoblanadi.
 *   Stack — ekranlar o'ngdan kiradi, chapdan surib orqaga qaytiladi (dars va testda o'chirilgan — slayder/tasodifiy chiqish).
 */

import { Manrope_400Regular, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { Marcellus_400Regular } from '@expo-google-fonts/marcellus';
import { useFonts, YoungSerif_400Regular } from '@expo-google-fonts/young-serif';
import { Stack, router, usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { StoreProvider, markActive } from '@/store';
import { C, SCHEME, onTheme } from '@/core/theme';
import { routeChanged, touched } from '@/core/perf';

const NO_SWIPE = { gestureEnabled: false, fullScreenGestureEnabled: false };

export default function RootLayout() {
  const path = usePathname();
  useEffect(() => { routeChanged(path); }, [path]);
  // Bildirishnoma bosilsa — tegishli ekranga (masalan, kechki tahlil)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url;
      if (typeof url === 'string') router.push(url as never);
    });
    return () => sub.remove();
  }, []);
  // Mavzu almashsa — butun ekranlar daraxti yangi ranglar bilan qayta quriladi, keyin Sozlamalarga qaytiladi
  const [themeKey, setThemeKey] = useState(0);
  useEffect(() => onTheme(() => { setThemeKey((k) => k + 1); setTimeout(() => router.navigate('/sozlamalar'), 60); }), []);
  useFonts({ YoungSerif_400Regular, Marcellus_400Regular, Manrope_400Regular, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });
  return (
    <StoreProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <View key={themeKey} style={{ flex: 1, backgroundColor: C.bg }} onTouchStart={() => { markActive(); touched(); }}>
        <StatusBar style={SCHEME === 'light' ? 'dark' : 'light'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg },
          gestureEnabled: true, fullScreenGestureEnabled: true, animation: 'slide_from_right' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="science/[id]" options={NO_SWIPE} />
          <Stack.Screen name="v2/[id]" options={NO_SWIPE} />
          <Stack.Screen name="chess/index" options={NO_SWIPE} />
          <Stack.Screen name="chess/bot" options={NO_SWIPE} />
          <Stack.Screen name="chess/review" options={NO_SWIPE} />
          <Stack.Screen name="chess/opening" options={NO_SWIPE} />
          <Stack.Screen name="test" options={NO_SWIPE} />
          <Stack.Screen name="library/quote/[id]" options={{ presentation: 'modal' }} />
        </Stack>
      </View>
      </GestureHandlerRootView>
    </StoreProvider>
  );
}
