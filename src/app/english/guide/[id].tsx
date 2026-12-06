/**
 * english/guide/[id].tsx — mavzu qo'llanmasi: Asos → O'rta → Advanced, hiylalar, tipik xatolar, o'zini tekshirish.
 *   Daraja tanlansa — faqat o'sha darajagacha bo'limlar (tanlov saqlanadi). Grammar mavzusida — drill tugmasi.
 *   Inglizcha misollar: 🔊 — gapni eshitish va tarjimasini ochish; har so'z bosilsa — o'zi eshitiladi + ma'nosi.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { createContext, useContext, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dayKey } from '@/core/date';
import { KEYS, readJSON, writeJSON } from '@/core/storage';
import { C, R } from '@/core/theme';
import { Button, Card, T } from '@/core/ui/kit';
import { contentOf } from '@/features/english/drill/content';
import { toggleCheck, useDrill } from '@/features/english/drill/store';
import { pieces, plain, sayWord, useExamples, wordInfo, type ExInfo, type WordInfo } from '@/features/english/guide/examples';
import { guideOf, spans, visibleSections, type Block, type Level } from '@/features/english/guide/guide';
import { s } from '@/features/english/practice/kit';
import { say, stopSpeaking } from '@/features/english/speak';

const LEVELS: { l: Level; label: string }[] = [
  { l: 0, label: 'Hammasi' }, { l: 1, label: '🟢 Asos' }, { l: 2, label: "🟡 O'rta" }, { l: 3, label: '🔴 Advanced' },
];

export default function GuideScreen() {
  const insets = useSafeAreaInsets();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const g = guideOf(id);
  const drill = contentOf(id);
  const { data, reload } = useDrill();
  const [lvl, setLvl] = useState<Level>(0);
  useEffect(() => { readJSON<Level>(KEYS.guideLevel, 0).then(setLvl); }, []);
  const pick = (l: Level) => { setLvl(l); writeJSON(KEYS.guideLevel, l); };
  const ex = useExamples(g);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [word, setWord] = useState<WordInfo | null>(null);
  const ctx: Ctx = {
    ex: ex.items, open,
    onSentence: (k) => {
      say('guide', 'en', k);
      setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
    },
    onWord: (w, k) => { const info = wordInfo(w, ex.items[k]); setWord(info); sayWord(info); },
  };

  const today = dayKey();
  const checked = data?.checks[today]?.includes(id) ?? false;

  if (!g) {
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <View style={s.top}><Pressable onPress={() => router.back()} hitSlop={12}><T size={22}>‹</T></Pressable></View>
        <View style={s.body}><T dim>Qo'llanma topilmadi.</T></View>
      </View>
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.top}>
        <Pressable onPress={() => router.back()} hitSlop={12}><T size={22}>‹</T></Pressable>
        <T bold size={17} style={{ flex: 1 }} lines={1}>{g.title}</T>
        <Pressable onPress={() => router.push({ pathname: '/nobu/chat', params: { key: `drill:${id}` } })} hitSlop={10}>
          <T size={15} color={C.green}>❓ Savol</T>
        </Pressable>
      </View>
      <ExCtx.Provider value={ctx}>
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + (word ? 220 : 40) }]}>
        <T dim size={13}>{g.meta}</T>
        <T dim size={12}>
          🔊 — gapni eshitish va tarjimasi · so'zni bosing — o'zi eshitiladi
          {ex.state === 'loading' ? ' · tarjimalar yuklanmoqda…' : ex.state === 'error' ? " · tarjima olinmadi (internet?)" : ex.state === 'offline' ? ' · tarjima uchun server ulanmagan' : ''}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {LEVELS.map((x) => (
            <Pressable key={x.l} onPress={() => pick(x.l)}
              style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
                borderColor: lvl === x.l ? C.green : C.cardBorder, backgroundColor: lvl === x.l ? C.greenSoft : 'transparent' }}>
              <T size={13} bold={lvl === x.l} color={lvl === x.l ? C.green : C.dim}>{x.label}</T>
            </Pressable>
          ))}
        </View>

        {visibleSections(g, lvl).map((sec) => (
          <Card key={sec.title} style={{ gap: 10 }}>
            <T bold size={17}>{sec.title}</T>
            {sec.blocks.map((b, i) => <BlockView key={i} b={b} />)}
          </Card>
        ))}

        {drill && <Button label="▶︎ Drill: gaplarni tarjima qil" onPress={() => router.push(`/english/drill/${id}`)} />}
        <Button kind="ghost" label={checked ? '✅ Bugun bajarildi' : "☐ Bajardim deb belgilash"}
          onPress={() => { toggleCheck(today, id).then(reload); }} />
      </ScrollView>
      </ExCtx.Provider>

      {word && (
        <>
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}>
            <Pressable style={{ flex: 1 }} onPress={() => { stopSpeaking(); setWord(null); }} accessibilityLabel="Yopish" />
          </Animated.View>
          <Animated.View entering={SlideInDown.duration(260)} exiting={SlideOutDown.duration(200)}
            style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 12, padding: 16, gap: 6,
              borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.goldSoft }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T bold size={22}>{word.surface}</T>
                <T dim size={13}>{[word.lemma !== word.surface.toLowerCase() ? word.lemma : '', word.ipa].filter(Boolean).join(' · ')}</T>
              </View>
              <Pressable onPress={() => sayWord(word)} hitSlop={8} accessibilityLabel="Qayta eshitish"
                style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.goldSoft }}>
                <T size={20}>🔊</T>
              </Pressable>
            </View>
            <T size={16}>{word.uz || "Ma'nosi topilmadi — 🔊 bilan gap tarjimasini oching"}</T>
          </Animated.View>
        </>
      )}
    </View>
  );
}

interface Ctx { ex: Record<string, ExInfo>; open: Set<string>; onSentence: (key: string) => void; onWord: (w: string, key: string) => void }
const ExCtx = createContext<Ctx | null>(null);

function Spans({ x }: { x: string }) {
  return spans(x).map((p, i) => (
    <Text key={i} style={[p.b && { fontWeight: '700', color: C.green }, p.i && { fontStyle: 'italic' },
      p.s && { textDecorationLine: 'line-through', color: C.red }]}>{p.x}</Text>
  ));
}

/** Matn: inglizcha misollarda har so'z bosiladi, oxirida 🔊 (gap + tarjima). sound=false — 🔊 qo'yilmaydi (EN: blokda alohida). */
function Rich({ x, size = 15, color, sound = true }: { x: string; size?: number; color?: string; sound?: boolean }) {
  const ctx = useContext(ExCtx);
  const ps = ctx ? pieces(x) : [];
  if (!ctx || !ps.some((p) => p.en)) {
    return <Text style={{ color: color ?? C.text, fontSize: size, lineHeight: size * 1.45 }}><Spans x={x} /></Text>;
  }
  const shown = sound ? ps.filter((p) => p.en && ctx.open.has(p.key) && ctx.ex[p.key]?.tr) : [];
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: color ?? C.text, fontSize: size, lineHeight: size * 1.45 }}>
        {ps.map((p, i) => p.en ? (
          <Text key={i}>
            {spans(p.raw).map((sp, j) => (
              <Text key={j} style={[sp.b && { fontWeight: '700', color: C.green }, sp.i && { fontStyle: 'italic' }]}>
                {sp.x.split(/([A-Za-z][A-Za-z'’]*)/).map((t, k) => (k % 2 === 1
                  ? <Text key={k} onPress={() => ctx.onWord(t, p.key)} suppressHighlighting={false}>{t}</Text>
                  : t))}
              </Text>
            ))}
            {sound && <Text onPress={() => ctx.onSentence(p.key)} style={{ color: C.gold }} accessibilityLabel="Gapni eshitish va tarjimasi">{' 🔊 '}</Text>}
          </Text>
        ) : <Spans key={i} x={p.raw} />)}
      </Text>
      {shown.map((p) => (
        <Text key={p.key} style={{ color: C.gold, fontSize: size - 2, lineHeight: (size - 2) * 1.4 }}>↳ {ctx.ex[p.key].tr}</Text>
      ))}
    </View>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case 'p': return <Rich x={b.x} />;
    case 'list':
      return (
        <View style={{ gap: 6 }}>
          {b.items.map((it, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <T color={C.green}>•</T>
              <View style={{ flex: 1 }}><Rich x={it} /></View>
            </View>
          ))}
        </View>
      );
    case 'tip':
    case 'warn': {
      const warn = b.t === 'warn';
      return (
        <View style={{ padding: 12, borderRadius: R - 4, backgroundColor: warn ? C.redSoft : C.goldSoft }}>
          <Rich x={b.x} size={14} />
        </View>
      );
    }
    case 'ex':
      return <ExBlock en={b.en} uz={b.uz} />;
    case 'table':
      return (
        <View style={{ borderWidth: 1, borderColor: C.cardBorder, borderRadius: R - 6, overflow: 'hidden' }}>
          {b.head && <Row cells={b.head} head />}
          {b.rows.map((r, i) => <Row key={i} cells={r} odd={i % 2 === 1} />)}
        </View>
      );
  }
}

/** EN: misol — gap (so'zlari bosiladi), 🔊, tarjimasi doim ko'rinadi, pastida izoh. */
function ExBlock({ en, uz }: { en: string; uz: string }) {
  const ctx = useContext(ExCtx);
  const key = plain(en).trim();
  const tr = ctx?.ex[key]?.tr;
  return (
    <View style={{ padding: 10, borderRadius: R - 4, backgroundColor: C.codeBg, gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><ExSentence x={en} k={key} /></View>
        <Pressable onPress={() => say('guide', 'en', key)} hitSlop={10} accessibilityLabel="Gapni eshitish"><T size={16}>🔊</T></Pressable>
      </View>
      {!!tr && <T size={13} color={C.gold}>{tr}</T>}
      {!!uz && <Rich x={uz} size={13} color={C.dim} sound={false} />}
    </View>
  );
}

/** EN: gapi — har so'z bosiladi (isEnglish tekshiruvisiz: bu blok har doim inglizcha). */
function ExSentence({ x, k }: { x: string; k: string }) {
  const ctx = useContext(ExCtx);
  return (
    <Text style={{ color: C.text, fontSize: 15, lineHeight: 15 * 1.45 }}>
      {spans(x).map((sp, j) => (
        <Text key={j} style={[sp.b && { fontWeight: '700', color: C.green }, sp.i && { fontStyle: 'italic' },
          sp.s && { textDecorationLine: 'line-through', color: C.red }]}>
          {ctx ? sp.x.split(/([A-Za-z][A-Za-z'’]*)/).map((t, i) => (i % 2 === 1 ? <Text key={i} onPress={() => ctx.onWord(t, k)}>{t}</Text> : t)) : sp.x}
        </Text>
      ))}
    </Text>
  );
}

/** Jadval qatori: ekran eniga sig'adi; 3+ ustunda birinchisi torroq va shrift kichikroq. */
function Row({ cells, head, odd }: { cells: string[]; head?: boolean; odd?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: head ? C.surface2 : odd ? C.subtle : 'transparent' }}>
      {cells.map((c, i) => (
        <View key={i} style={{ flex: i === 0 && cells.length > 2 ? 0.7 : 1, padding: cells.length > 3 ? 5 : 7, borderLeftWidth: i ? 1 : 0, borderColor: C.cardBorder }}>
          {head ? <T bold size={cells.length > 3 ? 11 : 12}>{plain(c)}</T> : <Rich x={c} size={cells.length > 3 ? 11 : 12.5} />}
        </View>
      ))}
    </View>
  );
}
