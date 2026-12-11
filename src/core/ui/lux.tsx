/**
 * lux.tsx — Bayt ul-mol uslubidagi umumiy bo'laklar (O'rganish, Kutubxona, Shaxmat bir xil ko'rinsin):
 *   Head     — oltin sarlavha (Marcellus) + izoh + o'ngda dumaloq tugma
 *   Hero     — asosiy karta: oltin chegara sekin yonib-o'chadi
 *   Tile     — kichik karta (bosilganda biroz kichrayadi)
 *   GrowBar  — progress chizig'i 0 dan to'lib boradi
 *   Sec      — bo'lim sarlavhasi + o'ngda havola
 *   Carousel — gorizontal, kartama-karta to'xtaydi, pastida nuqtalar
 *   Icon     — chiziqli SVG belgilar (emoji o'rniga)
 *   enter(i) — kartalar ketma-ket pastdan chiqadi
 * Telefonda "Reduce Motion" yoqilgan bo'lsa, Reanimated animatsiyalarni o'zi o'chiradi (ReduceMotion.System).
 */

import { Children, ReactNode, useEffect, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, {
  Easing, FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { C, FONT_INSCR, FONT_UI, PAD } from '@/core/theme';

export const enter = (i: number) => FadeInDown.delay(i * 70).duration(380).easing(Easing.out(Easing.cubic));

export function Head({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(320)} style={s.head}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
        {sub ? <Text style={s.sub}>{sub}</Text> : null}
      </View>
      {right}
    </Animated.View>
  );
}

export function RoundBtn({ icon, label, onPress, color = C.dim }: { icon: IconName; label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} hitSlop={6} style={({ pressed }) => [s.round, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} color={color} size={20} />
    </Pressable>
  );
}

/** Asosiy karta. glow — oltin chegara 5 s davomida sekin yonib-o'chadi. */
export function Hero({ children, style, onPress, label }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; label?: string }) {
  const g = useSharedValue(0);
  useEffect(() => {
    g.value = withDelay(900, withRepeat(withTiming(1, { duration: 2500, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [g]);
  const a = useAnimatedStyle(() => ({ borderColor: interpolateColor(g.value, [0, 1], [C.goldSoft, 'rgba(227,184,96,0.42)']) }));
  const body = <Animated.View style={[s.hero, a, style]}>{children}</Animated.View>;
  return onPress ? <Tap onPress={onPress} label={label}>{body}</Tap> : body;
}

/** Bosilganda 0.97 ga kichrayib, prujina bilan qaytadi. */
export function Tap({ children, onPress, style, label }: { children: ReactNode; onPress: () => void; style?: ViewStyle; label?: string }) {
  const k = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      onPressIn={() => { k.value = withTiming(0.97, { duration: 90 }); }}
      onPressOut={() => { k.value = withSpring(1, { damping: 14, stiffness: 260 }); }}>
      <Animated.View style={[style, a]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Tile({ children, onPress, style, label }: { children: ReactNode; onPress?: () => void; style?: ViewStyle; label?: string }) {
  if (!onPress) return <View style={[s.tile, style]}>{children}</View>;
  return <Tap onPress={onPress} style={{ ...s.tile, ...style }} label={label}>{children}</Tap>;
}

/** Progress 0…1 — chiziq ochilganda 0 dan to'ladi (kenglik piksel bilan, foiz emas — barqaror). */
export function GrowBar({ value, color = C.gold, delay = 250, height = 4 }: { value: number; color?: string; delay?: number; height?: number }) {
  const [w, setW] = useState(0);
  const v = useSharedValue(0);
  const target = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  useEffect(() => {
    if (w > 0) v.value = withDelay(delay, withTiming(target * w, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [w, target, delay, v]);
  const a = useAnimatedStyle(() => ({ width: v.value }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[s.track, { height, borderRadius: height / 2 }]}>
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, a]} />
    </View>
  );
}

export function Sec({ title, right, onRight }: { title: string; right?: string; onRight?: () => void }) {
  return (
    <View style={s.sec}>
      <Text style={s.h2}>{title}</Text>
      {right ? (onRight
        ? <Pressable onPress={onRight} hitSlop={10}><Text style={[s.secRight, { color: C.gold }]}>{right}</Text></Pressable>
        : <Text style={s.secRight}>{right}</Text>) : null}
    </View>
  );
}

/** Gorizontal karusel: ekran chetigacha chiqadi, kartama-karta to'xtaydi. item — bitta karta kengligi. */
export function Carousel({ children, item, gap = 12, dots = true }: { children: ReactNode; item: number; gap?: number; dots?: boolean }) {
  const n = Children.count(children);
  const [i, setI] = useState(0);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const k = Math.round(e.nativeEvent.contentOffset.x / (item + gap));
    const c = Math.max(0, Math.min(n - 1, k));
    if (c !== i) setI(c);
  };
  return (
    <View style={{ gap: 10, marginHorizontal: -PAD }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast"
        snapToInterval={item + gap} snapToAlignment="start" disableIntervalMomentum
        onScroll={onScroll} scrollEventThrottle={32}
        contentContainerStyle={{ paddingHorizontal: PAD, gap }}>
        {children}
      </ScrollView>
      {dots && n > 1 ? (
        <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: n }, (_, k) => <Dot key={k} on={k === i} />)}
        </View>
      ) : null}
    </View>
  );
}

function Dot({ on }: { on: boolean }) {
  const a = useAnimatedStyle(() => ({
    width: withTiming(on ? 16 : 4, { duration: 220 }),
    backgroundColor: withTiming(on ? C.gold : C.subtle2, { duration: 220 }),
  }));
  return <Animated.View style={[s.dot, a]} />;
}

// ── Belgilar (chiziqli SVG) ───────────────────────────────────────────────────
export type IconName = 'stats' | 'grammar' | 'listen' | 'write' | 'speak' | 'film' | 'book' | 'check' | 'chevron'
  | 'plus' | 'crown' | 'swords' | 'shield' | 'steps' | 'knight' | 'gear' | 'open'
  | 'upload' | 'download' | 'translate' | 'edit' | 'back' | 'trash' | 'refresh';
export function Icon({ name, color = C.dim, size = 20 }: { name: IconName; color?: string; size?: number }) {
  const p = { stroke: color, strokeWidth: 1.7, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'stats' && <Path {...p} d="M4 20V10M10 20V4M16 20v-7M22 20H2" />}
      {name === 'grammar' && <Path {...p} d="M4 6h16M4 12h10M4 18h13" />}
      {name === 'listen' && <><Path {...p} d="M4 14v-2a8 8 0 0116 0v2" /><Rect {...p} x={3} y={14} width={4} height={6} rx={1.5} /><Rect {...p} x={17} y={14} width={4} height={6} rx={1.5} /></>}
      {name === 'write' && <Path {...p} d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3" />}
      {name === 'speak' && <><Rect {...p} x={9} y={3} width={6} height={11} rx={3} /><Path {...p} d="M5 11a7 7 0 0014 0M12 18v3" /></>}
      {name === 'film' && <><Rect {...p} x={3} y={5} width={18} height={14} rx={2} /><Path {...p} d="M10 9l5 3-5 3z" /></>}
      {name === 'book' && <Path {...p} d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10" />}
      {name === 'check' && <Path {...p} d="M5 12l5 5 9-10" />}
      {name === 'chevron' && <Path {...p} d="M9 6l6 6-6 6" />}
      {name === 'plus' && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === 'crown' && <Path {...p} d="M12 3v4M10 5h4M8 21h8M9 21l1-9h4l1 9M8 12h8" />}
      {name === 'swords' && <Path {...p} d="M4 20L20 4M14 4h6v6M4 4l6 6M14 14l6 6" />}
      {name === 'shield' && <Path {...p} d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6l8-3z" />}
      {name === 'steps' && <Path {...p} d="M4 18h4v-6h4V8h4V4h4" />}
      {name === 'knight' && <Path {...p} d="M8 20h9M9 20c0-4 2-5 2-8l-4 1-1-2 5-6c3 0 6 3 6 8v7" />}
      {name === 'gear' && <><Circle {...p} cx={12} cy={12} r={3} /><Path {...p} d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" /></>}
      {name === 'open' && <Path {...p} d="M4 5h7a3 3 0 013 3v12a2 2 0 00-2-2H4zM20 5h-5a3 3 0 00-3 3v12a2 2 0 012-2h6z" />}
      {name === 'upload' && <><Path {...p} d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><Path {...p} d="M14 3v5h5M12 18v-6M9 15l3-3 3 3" /></>}
      {name === 'download' && <Path {...p} d="M12 4v11M7 10l5 5 5-5M5 20h14" />}
      {name === 'translate' && <Path {...p} d="M4 5h8M8 3v2M5 13c2-2 4-5 5-8M6 9c1 2 3 4 5 5M13 21l4-9 4 9M14.5 18h5" />}
      {name === 'edit' && <Path {...p} d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3" />}
      {name === 'back' && <Path {...p} d="M15 6l-6 6 6 6" />}
      {name === 'trash' && <Path {...p} d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />}
      {name === 'refresh' && <Path {...p} d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7" />}
    </Svg>
  );
}

export const LX = {
  kicker: { fontSize: 12, letterSpacing: 1.5, fontFamily: FONT_UI.sb, color: C.gold },
  big: { color: C.text, fontSize: 46, fontFamily: FONT_UI.b, letterSpacing: -1 },
  label: { fontSize: 13, fontFamily: FONT_UI.sb },
  value: { color: C.text, fontSize: 17, fontFamily: FONT_UI.b },
  dim: { color: C.dim, fontSize: 12, fontFamily: FONT_UI.r },
  iconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
  cta: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.gold },
  ctaText: { color: C.bg, fontSize: 15, fontFamily: FONT_UI.b },
  ghost: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.goldSoft, borderWidth: 1, borderColor: C.goldSoft },
  ghostText: { color: C.text, fontSize: 15, fontFamily: FONT_UI.sb },
} as const;

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 4 },
  title: { color: C.gold, fontFamily: FONT_INSCR, fontSize: 32 },
  sub: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.r },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.subtle2, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  hero: { backgroundColor: C.card, borderWidth: 1, borderRadius: 24, padding: 20, gap: 8 },
  tile: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 18, padding: 14, gap: 6 },
  track: { backgroundColor: C.subtle2, overflow: 'hidden' },
  sec: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 10 },
  h2: { color: C.text, fontFamily: FONT_INSCR, fontSize: 22 },
  secRight: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.sb },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 4, borderRadius: 2 },
});
