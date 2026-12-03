/**
 * word-card.tsx — kitobdagi so'z kartochkasi (pastdan chiqadigan oyna).
 * Ota ekran `anim` (0 → 1) ni boshqaradi: shu qiymat bilan kitob orqaga ketadi, kartochka chiqadi.
 * Pastga surilsa yopiladi.
 */
import { useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

import { C, PAD } from '@/core/theme';
import { T } from '@/core/ui/kit';
import { say } from '@/features/english/speak';
import type { Pos } from '@/features/library/gloss';

const POS: Record<Pos, string> = { n: 'ot', v: "fe'l", a: 'sifat', r: 'ravish', x: "so'z" };

export interface CardData {
  id: string;                 // so'z bazasidagi id (yoki bk-<so'z> — hali bazada yo'q)
  word: string;
  ipa?: string;
  pos: Pos;
  tr: string;
  example?: string;           // bazadagi misol
  sentence: string;           // kitobdagi gap
  surface: string;            // gapdagi ko'rinishi (ajratib ko'rsatish uchun)
  base: string | null;        // bazada bo'lsa — qaysi bazada; null — yangi so'z
  status?: string;            // o'rganilgan bo'lsa — holati
  para?: string;              // butun xatboshi (iqtibos uchun)
}

const SERIF = 'Georgia';

export function WordSheet({ card, anim, bottom, onClose, onKnow, onLearn, onQuote, onAsk }: {
  card: CardData; anim: Animated.Value; bottom: number;
  onClose: () => void; onKnow: () => void; onLearn: () => void;
  onQuote: (text: string) => void; onAsk: (text: string) => void;
}) {
  const drag = useRef(new Animated.Value(0)).current;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 90 || g.vy > 0.8) { onClose(); setTimeout(() => drag.setValue(0), 300); }
      else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
    },
  })).current;

  const translateY = Animated.add(anim.interpolate({ inputRange: [0, 1], outputRange: [600, 0] }), drag);
  const i = card.sentence.toLowerCase().indexOf(card.surface.toLowerCase());
  const pre = i >= 0 ? card.sentence.slice(0, i) : card.sentence;
  const mid = i >= 0 ? card.sentence.slice(i, i + card.surface.length) : '';
  const post = i >= 0 ? card.sentence.slice(i + card.surface.length) : '';
  const isNew = !card.base;

  return (
    <Animated.View style={[s.sheet, { paddingBottom: bottom + 18, transform: [{ translateY }] }]} {...pan.panHandlers}>
      <View style={s.grip} />
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.word}>{card.word}</Text>
          {!!card.ipa && <T dim>{card.ipa}</T>}
        </View>
        <Pressable style={s.play} hitSlop={8} onPress={() => say(card.id, 'w', card.word)}>
          <T size={20} color={C.onAccent}>🔊</T>
        </Pressable>
      </View>

      <View style={[s.row, { gap: 8, marginVertical: 10, flexWrap: 'wrap' }]}>
        <Text style={[s.chip, { color: C.green, backgroundColor: C.greenSoft }]}>{POS[card.pos]}</Text>
        <Text style={[s.chip, isNew ? { color: C.green, backgroundColor: C.greenSoft } : { color: C.gold, backgroundColor: C.goldSoft }]}>
          {isNew ? "Yangi so'z" : `Bazada bor · ${card.base}`}
        </Text>
        {!!card.status && <Text style={[s.chip, { color: C.dim, backgroundColor: C.subtle }]}>{card.status}</Text>}
      </View>

      <Text style={s.tr}>{card.tr}</Text>

      <T dim size={12}>Kitobdan</T>
      <View style={[s.row, { alignItems: 'flex-start', marginBottom: 10 }]}>
        <Text style={s.sent}>{pre}<Text style={{ color: C.green, fontWeight: '700' }}>{mid}</Text>{post}</Text>
        <Pressable hitSlop={10} onPress={() => say(`ebook-s`, 'x', card.sentence)}><T size={18} color={C.green}>🔊</T></Pressable>
      </View>

      {!!card.example && card.example !== card.sentence && (
        <>
          <T dim size={12}>Misol</T>
          <View style={[s.row, { alignItems: 'flex-start', marginBottom: 14 }]}>
            <Text style={[s.sent, { color: C.dim }]}>{card.example}</Text>
            <Pressable hitSlop={10} onPress={() => say(card.id, 's', card.example!)}><T size={18} color={C.green}>🔊</T></Pressable>
          </View>
        </>
      )}

      <View style={[s.row, { gap: 8, marginBottom: 10, flexWrap: 'wrap' }]}>
        <Pressable style={s.mini} onPress={() => onQuote(card.sentence)}><T size={13}>❝ Gapni saqlash</T></Pressable>
        {!!card.para && card.para !== card.sentence && (
          <Pressable style={s.mini} onPress={() => onQuote(card.para!)}><T size={13}>❝ Xatboshini</T></Pressable>
        )}
        <Pressable style={s.mini} onPress={() => onAsk(card.sentence)}><T size={13}>💬 Ustozdan so'rash</T></Pressable>
      </View>

      <View style={[s.row, { gap: 10, marginTop: 4 }]}>
        <Pressable style={s.btn} onPress={onKnow}><T bold>Bilaman</T></Pressable>
        <Pressable style={[s.btn, s.btnMain]} onPress={onLearn}><T bold color={C.onAccent}>+ Takrorlashga</T></Pressable>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: PAD + 4, paddingTop: 10, borderWidth: 1, borderColor: C.cardBorder },
  grip: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.subtle2, alignSelf: 'center', marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  word: { color: C.text, fontSize: 28, fontWeight: '700' },
  play: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  chip: { fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  tr: { color: C.text, fontSize: 19, marginBottom: 12 },
  sent: { flex: 1, color: C.text, fontSize: 16, lineHeight: 24, fontFamily: SERIF },
  btn: { flex: 1, paddingVertical: 13, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: C.cardBorder },
  btnMain: { backgroundColor: C.green, borderColor: C.green },
  mini: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: C.cardBorder },
});
