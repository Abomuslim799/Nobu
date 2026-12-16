/**
 * Farobiy — o'qish olami: O'rganish, Miya (shaxmat), Kutubxona, Nobu. Har biri o'z ekraniga ochiladi.
 */

import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { C, FONT_INSCR } from '@/core/theme';
import { Card, Screen, T } from '@/core/ui/kit';
import { ARCHIVE } from '@/features/archive';
import { SUBJECTS } from '@/features/subjects';
import { Icon, type IconName } from '@/core/ui/lux';

const ALL_ITEMS = [
  { href: '/learn', icon: 'open' as IconName, title: "O'rganish", about: SUBJECTS.map((x) => x.title).join(' · ') },
  { href: '/brain', icon: 'knight' as IconName, title: 'Miya', about: 'Shaxmat masalalari' },
  { href: '/library', icon: 'book' as IconName, title: 'Kutubxona', about: "Kitoblar va iqtiboslar" },
  { href: '/nobu', icon: null, title: 'Nobu', about: 'Yordamchi: suhbat va tahlil' },
] as const;
const ITEMS = ALL_ITEMS.filter((x) => !(x.href === '/brain' && ARCHIVE.brainGames && ARCHIVE.chess));

export default function Farobiy() {
  return (
    <Screen>
      <Text style={s.title}>Farobiy</Text>
      {ITEMS.map((it, i) => (
        <Animated.View key={it.href} entering={FadeInDown.delay(i * 50).duration(300)}>
          <Pressable onPress={() => router.push(it.href)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={s.icon}>{it.icon ? <Icon name={it.icon} color={C.gold} size={26} /> : <Text style={{ fontSize: 26, color: C.gold }}>✦</Text>}</View>
              <View style={{ flex: 1 }}>
                <T size={18} bold>{it.title}</T>
                <T dim size={13}>{it.about}</T>
              </View>
              <T dim size={22}>›</T>
            </Card>
          </Pressable>
        </Animated.View>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  title: { color: C.gold, fontFamily: FONT_INSCR, fontSize: 32, marginBottom: 6 },
  icon: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
});
