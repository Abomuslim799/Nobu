/**
 * library/read/[id].tsx — ilova ichida kitob o'qish (telefon uchun).
 *
 * - Kitob qismlarga bo'lingan (~3–4 daqiqa): pastda ◀ ▶, yuqorida qism ichidagi o'qish chizig'i.
 * - Joy o'zi saqlanadi (bob, qism, aylantirish nuqtasi) — qaytib ochsangiz o'sha joydan.
 * - Taymer faqat FAOL vaqtni sanaydi: ilova fonda bo'lsa yoki 2 daqiqa tegmasangiz — to'xtaydi.
 * - Xatboshini bosib turing: iqtibos qilib saqlash, belgi qo'yish yoki Ustozdan so'rash.
 * - Qism oxirida: o'z fikringiz va Ustoz bilan muhokama.
 * Params: c, p — bob va qism (belgidan ochilganda), y — aylantirish nuqtasi.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, PAD } from '@/core/theme';
import { useProgress } from '@/store';
import { Button, T } from '@/core/ui/kit';
import { clock } from '@/features/library/reading';
import {
  doneShare, getState, loadText, partKey, readMinutes, saveState, EBOOKS,
  type EBlock, type EState, type EText,
} from '@/features/library/ebook';

const IDLE_MS = 120_000;                       // shuncha vaqt tegilmasa — o'qimayapti deb hisoblanadi
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });

export default function Reader() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; c?: string; p?: string; y?: string }>();
  const { data, startReading, tickReading, saveBook, saveQuote } = useProgress();
  const book = data.books.find((b) => b.id === params.id);
  const info = book?.ebook ? EBOOKS[book.ebook] : undefined;

  const [text, setText] = useState<EText | null>(null);
  const [st, setSt] = useState<EState | null>(null);
  const [err, setErr] = useState('');
  const [menu, setMenu] = useState(false);
  const [frac, setFrac] = useState(0);         // qism ichida qancha o'qildi (0..1)

  // ── Yuklash ──
  const ebookId = book?.ebook;
  const bookId = book?.id;
  const load = useCallback(async (refresh = false) => {
    if (!ebookId || !bookId) return;
    setErr('');
    try {
      const [t, s] = await Promise.all([loadText(ebookId, { refresh }), getState(bookId)]);
      if (params.c !== undefined) s.pos = { c: Number(params.c) || 0, p: Number(params.p) || 0, y: Number(params.y) || 0 };
      s.pos.c = Math.min(s.pos.c, t.chapters.length - 1);
      s.pos.p = Math.min(s.pos.p, t.chapters[s.pos.c].parts.length - 1);
      setText(t); setSt(s);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [ebookId, bookId, params.c, params.p, params.y]);
  useEffect(() => { load(); }, [load]);

  const update = useCallback((f: (s: EState) => EState) => {
    setSt((old) => {
      if (!old || !book) return old;
      const next = f(old);
      saveState(book.id, next);
      return next;
    });
  }, [book]);

  // ── Taymer: faqat faol vaqt ──
  const mine = data.activeRead?.bookId === book?.id;
  const other = !!data.activeRead && !mine;
  const secs = useRef(mine ? data.activeRead?.secs ?? 0 : 0);
  const touched = useRef(Date.now());
  const [shown, setShown] = useState(secs.current);
  const [idle, setIdle] = useState(false);
  const touch = () => { touched.current = Date.now(); };
  useEffect(() => {
    if (!book || data.activeRead) return;
    startReading(book.id);
    tickReading(book.id, 0);
  }, [book, data.activeRead, startReading, tickReading]);
  useEffect(() => {
    if (!book || !mine) return;
    const id = book.id;
    const t = setInterval(() => {
      const away = AppState.currentState !== 'active' || Date.now() - touched.current > IDLE_MS;
      setIdle(away);
      if (away) return;
      secs.current += 1;
      setShown(secs.current);
      if (secs.current % 15 === 0) tickReading(id, secs.current);
    }, 1000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') touch(); else tickReading(id, secs.current); });
    return () => { clearInterval(t); sub.remove(); tickReading(id, secs.current); };
  }, [book, mine, tickReading]);

  // ── Aylantirish: joyni eslab qolish ──
  const scroll = useRef<ScrollViewInstance>(null);
  const ys = useRef<number[]>([]);
  const contentH = useRef(1);
  const viewH = useRef(1);
  const restored = useRef('');
  const here = st ? partKey(st.pos.c, st.pos.p) : '';
  useEffect(() => {
    if (!st || restored.current === here) return;
    restored.current = here;
    const y = st.pos.y ?? 0;
    setTimeout(() => scroll.current?.scrollTo({ y, animated: false }), 60);
  }, [here, st]);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    touch();
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    contentH.current = contentSize.height; viewH.current = layoutMeasurement.height;
    const max = Math.max(1, contentSize.height - layoutMeasurement.height);
    setFrac(Math.min(1, Math.max(0, contentOffset.y / max)));
  };
  const savePlace = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = Math.round(e.nativeEvent.contentOffset.y);
    update((s) => ({ ...s, pos: { ...s.pos, y } }));
  };

  if (!book || !info) {
    return <View style={[s.root, s.center]}><T>Kitob topilmadi.</T><Button kind="ghost" label="Orqaga" onPress={() => router.back()} /></View>;
  }
  if (err) {
    return (
      <View style={[s.root, s.center, { padding: PAD, gap: 12 }]}>
        <T color={C.red}>{err}</T>
        <Button label="Qayta urinish" onPress={() => load(true)} />
        <Button kind="ghost" label="Orqaga" onPress={() => router.back()} />
      </View>
    );
  }
  if (!text || !st) {
    return (
      <View style={[s.root, s.center, { gap: 12 }]}>
        <ActivityIndicator color={C.green} />
        <T dim>Kitob yuklanmoqda (birinchi marta — internet kerak)…</T>
      </View>
    );
  }

  const ch = text.chapters[st.pos.c];
  const part = ch.parts[st.pos.p];
  const key = partKey(st.pos.c, st.pos.p);
  const isLast = st.pos.c === text.chapters.length - 1 && st.pos.p === ch.parts.length - 1;
  const leftInChapter = ch.parts.slice(st.pos.p).reduce((a, x) => a + x.words, 0);
  const marked = st.marks.some((m) => m.c === st.pos.c && m.p === st.pos.p);
  const font = st.font;
  const family = st.serif ? SERIF : undefined;

  const go = (c: number, p: number) => {
    touch();
    restored.current = '';
    ys.current = [];
    setFrac(0);
    update((s) => ({ ...s, pos: { c, p, y: 0 } }));
  };
  const next = () => {
    const s2 = { ...st, done: { ...st.done, [key]: st.done[key] ?? Date.now() } };
    update(() => s2);
    const share = doneShare(text, s2);
    if (Math.abs(share - book.progress) > 0.001) saveBook({ ...book, progress: share, finished: share >= 1 });
    if (st.pos.p < ch.parts.length - 1) go(st.pos.c, st.pos.p + 1);
    else if (st.pos.c < text.chapters.length - 1) go(st.pos.c + 1, 0);
  };
  const prev = () => {
    if (st.pos.p > 0) go(st.pos.c, st.pos.p - 1);
    else if (st.pos.c > 0) go(st.pos.c - 1, text.chapters[st.pos.c - 1].parts.length - 1);
  };
  const discuss = (ask?: string) => router.push({
    pathname: '/nobu/chat', params: { key: `book:${book.id}:${st.pos.c}:${st.pos.p}`, ...(ask ? { ask } : {}) },
  });

  const blockAt = (y: number) => {
    let i = 0;
    ys.current.forEach((by, j) => { if (by <= y + 40) i = j; });
    return i;
  };
  const addMark = (i: number) => {
    const y = Math.max(0, (ys.current[i] ?? 0) - 12);
    const label = part.blocks[i]?.t.slice(0, 70) ?? ch.title;
    update((s) => ({ ...s, marks: [{ c: s.pos.c, p: s.pos.p, y, at: Date.now(), label }, ...s.marks] }));
  };
  const toggleMark = () => {
    touch();
    if (marked) update((s) => ({ ...s, marks: s.marks.filter((m) => !(m.c === s.pos.c && m.p === s.pos.p)) }));
    else addMark(blockAt(st.pos.y ?? 0));
  };
  const onLong = (b: EBlock, i: number) => {
    touch();
    Alert.alert(b.t.length > 120 ? `${b.t.slice(0, 120)}…` : b.t, undefined, [
      { text: '❝ Iqtibos qilib saqlash', onPress: () => saveQuote({ text: b.t, author: 'Naval Ravikant', bookId: book.id, tags: ['naval'] }) },
      { text: '🔖 Shu yerga belgi', onPress: () => addMark(i) },
      { text: '💬 Ustozdan so\'rash', onPress: () => discuss(b.t) },
      { text: 'Bekor', style: 'cancel' },
    ]);
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {/* Yuqori panel */}
      <View style={s.top}>
        <Pressable onPress={() => router.back()} hitSlop={12}><T size={22}>✕</T></Pressable>
        <View style={{ flex: 1 }}>
          <T bold lines={1}>{ch.title}</T>
          <T dim size={12}>
            {st.pos.c + 1}/{text.chapters.length}-bob · qism {st.pos.p + 1}/{ch.parts.length} · bob oxirigacha ~{readMinutes(leftInChapter)} daq
          </T>
        </View>
        <Pressable onPress={() => setMenu(!menu)} hitSlop={10} style={s.iconBtn}><T bold>Aa</T></Pressable>
        <Pressable onPress={toggleMark} hitSlop={10} style={s.iconBtn}><T size={18} color={marked ? C.green : C.dim}>{marked ? '★' : '☆'}</T></Pressable>
      </View>
      <View style={s.track}><View style={[s.fill, { width: `${Math.round(frac * 100)}%` }]} /></View>

      {menu && (
        <View style={s.menu}>
          <Pressable style={s.menuBtn} onPress={() => update((x) => ({ ...x, font: Math.max(15, x.font - 1) }))}><T bold>A−</T></Pressable>
          <T dim>{font}</T>
          <Pressable style={s.menuBtn} onPress={() => update((x) => ({ ...x, font: Math.min(28, x.font + 1) }))}><T bold size={19}>A+</T></Pressable>
          <Pressable style={[s.menuBtn, { flex: 1 }]} onPress={() => update((x) => ({ ...x, serif: !x.serif }))}>
            <Text style={{ color: C.text, fontFamily: st.serif ? undefined : SERIF }}>{st.serif ? 'Oddiy shrift' : 'Kitob shrifti'}</Text>
          </Pressable>
        </View>
      )}

      {other && <T dim size={12} style={{ paddingHorizontal: PAD }}>Boshqa kitob taymeri ishlayapti — bu o'qish vaqti hisoblanmaydi.</T>}

      <ScrollView ref={scroll} onScroll={onScroll} scrollEventThrottle={100} onTouchStart={touch}
        onScrollEndDrag={savePlace} onMomentumScrollEnd={savePlace}
        contentContainerStyle={{ paddingHorizontal: PAD + 6, paddingTop: 18, paddingBottom: 40, gap: font * 0.75 }}>
        {st.pos.p === 0 && <Text style={[s.chTitle, { fontFamily: family }]}>{ch.title}</Text>}
        {part.blocks.map((b, i) => (
          <Pressable key={`${key}-${i}`} delayLongPress={450} onLongPress={() => onLong(b, i)}
            onLayout={(e) => { ys.current[i] = e.nativeEvent.layout.y; }}>
            <Text selectable={false} style={[
              { color: C.text, fontSize: font, lineHeight: font * 1.6, fontFamily: family },
              b.k === 'h' && { fontWeight: '700', fontSize: font + 2, marginTop: font * 0.6 },
              b.k === 'q' && s.quote,
              b.k === 'li' && { paddingLeft: 12 },
            ]}>
              {b.k === 'li' ? '•  ' : ''}{b.t}
            </Text>
          </Pressable>
        ))}

        {/* Qism oxiri: fikr va muhokama */}
        <View style={s.endCard}>
          <T bold>Bu qismda nimani tushundim?</T>
          <TextInput key={key} style={s.input} multiline placeholder="Bir-ikki gap, o'z so'zlaringiz bilan (o'zbekcha yoki inglizcha)"
            placeholderTextColor={C.dim} defaultValue={st.notes[key] ?? ''} onFocus={touch}
            onEndEditing={(e) => { const v = e.nativeEvent.text.trim(); update((x) => ({ ...x, notes: { ...x.notes, [key]: v } })); }} />
          <Button kind="ghost" label="💬 Ustoz bilan muhokama" onPress={() => discuss()} />
          {isLast
            ? <Button label="✓ Kitob oxiri — belgilash" onPress={next} />
            : <Button label={st.pos.p < ch.parts.length - 1 ? 'Keyingi qism ▶' : 'Keyingi bob ▶'} onPress={next} />}
        </View>
      </ScrollView>

      {/* Pastki panel */}
      <View style={[s.bottom, { paddingBottom: insets.bottom + 6 }]}>
        <Pressable onPress={prev} hitSlop={10} style={s.nav} disabled={st.pos.c === 0 && st.pos.p === 0}>
          <T size={20} color={st.pos.c === 0 && st.pos.p === 0 ? C.cardBorder : C.text}>◀</T>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <View style={s.dots}>
            {ch.parts.map((_, i) => (
              <View key={i} style={[s.dot, st.done[partKey(st.pos.c, i)] ? { backgroundColor: C.green } : null,
                i === st.pos.p && { borderColor: C.green, transform: [{ scale: 1.3 }] }]} />
            ))}
          </View>
          <T dim size={12}>{mine ? `⏱ ${clock(shown)}${idle ? ' · pauza' : ''}` : '⏱ —'} · {Math.round(doneShare(text, st) * 100)}% kitob</T>
        </View>
        <Pressable onPress={next} hitSlop={10} style={s.nav} disabled={isLast}>
          <T size={20} color={isLast ? C.cardBorder : C.text}>▶</T>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: PAD, paddingVertical: 8 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  track: { height: 3, backgroundColor: C.card },
  fill: { height: 3, backgroundColor: C.green },
  menu: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: PAD, paddingVertical: 10, backgroundColor: C.card },
  menuBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: C.bg, alignItems: 'center' },
  chTitle: { color: C.text, fontSize: 28, fontWeight: '700', lineHeight: 36, marginBottom: 6 },
  quote: { borderLeftWidth: 3, borderLeftColor: C.green, paddingLeft: 12, fontStyle: 'italic' },
  endCard: { marginTop: 24, gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  input: { color: C.text, fontSize: 16, padding: 12, minHeight: 80, borderRadius: 12, backgroundColor: C.codeBg,
    borderWidth: 1, borderColor: C.cardBorder, textAlignVertical: 'top' },
  bottom: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, paddingTop: 8, gap: 8,
    borderTopWidth: 1, borderTopColor: C.cardBorder, backgroundColor: C.bg },
  nav: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
});
