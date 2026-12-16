/** parts.tsx — hayot ekranlari uchun kichik umumiy qismlar. */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C, FONT_INSCR, FONT_UI } from '@/core/theme';

export function Top({ title, sub, back = true }: { title: string; sub?: string; back?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 }}>
      {back ? (
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={L.back} accessibilityLabel="Orqaga" hitSlop={6}>
          <Text style={{ color: C.text, fontSize: 22, marginTop: -2 }}>‹</Text>
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={L.h1}>{title}</Text>
        {sub ? <Text style={L.dim}>{sub}</Text> : null}
      </View>
    </View>
  );
}
export const Box = ({ children, title, right }: { children: ReactNode; title?: string; right?: string }) => (
  <View style={L.card}>
    {title ? <View style={L.cardHead}><Text style={L.h2}>{title}</Text>{right ? <Text style={L.dim}>{right}</Text> : null}</View> : null}
    {children}
  </View>
);
export function Seg<T extends string>({ items, value, onChange }: { items: [T, string][]; value?: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {items.map(([k, t]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[L.seg, value === k && L.segOn]} accessibilityRole="button" accessibilityState={{ selected: value === k }}>
          <Text style={[L.segT, value === k && { color: C.text, fontFamily: FONT_UI.b }]}>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export const Btn = ({ label, onPress, ghost, disabled }: { label: string; onPress: () => void; ghost?: boolean; disabled?: boolean }) => (
  <Pressable onPress={onPress} disabled={disabled} style={[L.btn, ghost && L.btnGhost, disabled && { opacity: 0.4 }]} accessibilityRole="button">
    <Text style={[L.btnT, ghost && { color: C.text }]}>{label}</Text>
  </Pressable>
);
export const L = StyleSheet.create({
  back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.cardBorder, alignItems: 'center', justifyContent: 'center' },
  h1: { fontFamily: FONT_INSCR, fontSize: 30, color: C.gold },
  h2: { fontFamily: FONT_INSCR, fontSize: 22, color: C.text },
  dim: { color: C.dim, fontSize: 12, fontFamily: FONT_UI.r },
  txt: { color: C.text, fontSize: 15, fontFamily: FONT_UI.r },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 16, padding: 16, gap: 10, marginTop: 12 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  seg: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: C.cardBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  segOn: { borderColor: C.gold, backgroundColor: C.goldSoft },
  segT: { color: C.dim, fontSize: 14, fontFamily: FONT_UI.r },
  btn: { marginTop: 14, height: 52, borderRadius: 26, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.cardBorder },
  btnT: { color: C.bg, fontSize: 16, fontFamily: FONT_UI.b },
  chip: { minHeight: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, color: C.text, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, fontFamily: FONT_UI.r },
});
