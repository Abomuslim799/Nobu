/**
 * library/read/[id].tsx — ilova ichida kitob o'qish (telefon uchun).
 *
 * - Kitob qismlarga bo'lingan (~3–4 daqiqa): pastda ◀ ▶, yuqorida qism ichidagi o'qish chizig'i.
 * - Joy o'zi saqlanadi (bob, qism, aylantirish nuqtasi) — qaytib ochsangiz o'sha joydan.
 * - Taymer faqat FAOL vaqtni sanaydi: ilova fonda bo'lsa yoki 2 daqiqa tegmasangiz — to'xtaydi.
 * - Qalin so'zlar — hali bilmaganingiz ot va fe'llar: bosilsa kitob orqaga ketadi, so'z kartochkasi chiqadi
 *   (talaffuz, ovoz, kitobdagi gap, bazadagi misol). Kartochkadan tashqariga bitta teginish — yopadi.
 * - Gapni bosib turing: gapni yoki xatboshini iqtibos qilish, belgi, Ustozdan so'rash.
 *   Xatboshini ikki marta bosing — butun xatboshi iqtibos bo'ladi.
 * - Qism oxirida: o'z fikringiz va Ustoz bilan muhokama.
 * Params: c, p — bob va qism (belgidan ochilganda), y — aylantirish nuqtasi.
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, PAD } from '@/core/theme';
import { useProgress } from '@/store';
import { Button, T } from '@/core/ui/kit';
import { clock } from '@/features/library/reading';
import {
  bookWordId, downloadBook, GLOSS_V, indexItems, isStudy, uploadBookText, readGloss, tokenize, type Gloss,
} from '@/features/library/gloss';
import { WordSheet, type CardData } from '@/features/library/word-card';
import { ChapterNotesCard } from '@/features/library/chapter-notes';
import { useVocab } from '@/features/english/vocab/store';
import { BASES } from '@/features/english/vocab/base';
import { decay, STATUS_UI } from '@/features/english/vocab/srs';
import { CORE_WORDS } from '@/features/english/data/core';
import { say } from '@/features/english/speak';
import { FixSheet } from '@/features/library/fix-sheet';
import { downloadTranslation, getJob, jobOfEbook, saveFix } from '@/features/library/translate';
import {
  doneShare, getState, partKey, readMinutes, savedText, saveState, saveText,
  type EBlock, type EState, type EText,
} from '@/features/library/ebook';

const IDLE_MS = 120_000;                       // shuncha vaqt tegilmasa — o'qimayapti deb hisoblanadi
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });
const KNOWN_CORE = 600;                       // Core'ning eng ko'p ishlatiladigan 600 so'zi — o'zi qalin emas (bossa bo'ladi)
const CORE_RANK = new Map(CORE_WORDS.map((w, i) => [w.id, i]));

export default function Reader() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; c?: string; p?: string; y?: string }>();
  const { data, startReading, tickReading, saveBook, saveQuote } = useProgress();
  const book = data.books.find((b) => b.id === params.id);

  const [text, setText] = useState<EText | null>(null);
  const [st, setSt] = useState<EState | null>(null);
  const [err, setErr] = useState('');
  const [menu, setMenu] = useState(false);
  const [show, setShow] = useState<'tr' | 'o' | 'both'>('tr');   // tarjima qilingan kitob: tarjima / asli / ikkalasi
  const [fixIdx, setFixIdx] = useState<number | null>(null);    // tuzatilayotgan xatboshi (qism ichidagi raqami)
  const [frac, setFrac] = useState(0);         // qism ichida qancha o'qildi (0..1)

  // ── Yuklash: kitobni server tayyorlaydi, telefon tayyor nusxani bir marta yuklab oladi ──
  const ebookId = book?.ebook;
  const bookId = book?.id;
  type Srv = { done: number; total: number; running: boolean; error: string };
  const [srv, setSrv] = useState<Srv | null>(null);          // server hali tayyorlayapti
  const [oldText, setOldText] = useState<EText | null>(null); // avvalgi (so'zsiz) nusxa — kutmasdan o'qish uchun
  const sent = useRef(false);
  const open = useCallback(async (t: EText) => {
    if (!bookId) return;
    const s = await getState(bookId);
    if (params.c !== undefined) s.pos = { c: Number(params.c) || 0, p: Number(params.p) || 0, y: Number(params.y) || 0 };
    s.pos.c = Math.min(s.pos.c, t.chapters.length - 1);
    s.pos.p = Math.min(s.pos.p, t.chapters[s.pos.c].parts.length - 1);
    setSrv(null); setText(t); setSt(s);
  }, [bookId, params.c, params.p, params.y]);
  const load = useCallback(async () => {
    if (!ebookId) return;
    setErr('');
    // PDF tarjimondan kelgan kitob: matn serverdagi tarjimadan (bir marta yuklanadi, keyin internetsiz)
    const trJob = jobOfEbook(ebookId);
    if (trJob) {
      try {
        const t = await savedText(ebookId);
        return open(t ?? (await downloadTranslation(await getJob(trJob))));
      } catch (e) {
        return setErr(e instanceof Error ? e.message : String(e));
      }
    }
    try {
      const t = await savedText(ebookId);
      if (t?.server && (t.glossV ?? 0) >= GLOSS_V) return open(t);
      let r = await downloadBook(ebookId);
      if (r.ready) return open((await savedText(ebookId))!);
      // Sayt serverni to'sib qo'ysa (HTTP 403) — telefondagi matnni serverga beramiz, so'zlarini server tayyorlaydi.
      if (r.error && t?.chapters.length && !sent.current) {
        sent.current = true;
        r = await uploadBookText(ebookId, t.chapters);
      }
      setOldText(t);
      setSrv(r);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [ebookId, open]);
  useEffect(() => { load(); }, [load]);
  // Server tayyorlayotgan bo'lsa — har 6 soniyada holatini so'raymiz; tayyor bo'lishi bilan yuklab olamiz.
  useEffect(() => {
    if (!srv || !ebookId) return;
    const t = setTimeout(() => { load(); }, 6000);
    return () => clearTimeout(t);
  }, [srv, ebookId, load]);

  const update = useCallback((f: (s: EState) => EState) => {
    setSt((old) => {
      if (!old || !book) return old;
      const next = f(old);
      saveState(book.id, next);
      return next;
    });
  }, [book]);

  // ── So'zlar: ot va fe'llar (serverdan kitob bilan keladi), so'z bazasi, kartochka ──
  const { v: vocab, items, markBookWord } = useVocab();
  const index = useMemo(() => indexItems(items), [items]);
  const [gloss, setGloss] = useState<Record<string, Gloss[]>>({});
  const curKey = st ? partKey(st.pos.c, st.pos.p) : '';
  useEffect(() => {
    if (!text?.server || !ebookId) return;
    readGloss(ebookId).then(setGloss);
  }, [text, ebookId]);
  const preparing = !!srv;
  const preparingRef = useRef(false);
  preparingRef.current = preparing;
  const glossBy = useMemo(() => new Map((gloss[curKey] ?? []).map((g) => [g.w, g])), [gloss, curKey]);
  const lookup = useCallback((g: Gloss) => index.get(g.l) ?? index.get(g.w), [index]);
  const isKnown = useCallback((g: Gloss) => {
    const it = lookup(g);
    const stt = vocab?.states[it?.id ?? bookWordId(g.l)];
    if (stt) return decay(stt).st === 'easy';
    return it ? (CORE_RANK.get(it.id) ?? Infinity) < KNOWN_CORE : false;
  }, [lookup, vocab]);

  const anim = useRef(new Animated.Value(0)).current;
  const [card, setCard] = useState<(CardData & { fresh: CardData | null; g: Gloss }) | null>(null);
  const [sel, setSel] = useState<{ i: number; j: number; text: string } | null>(null);
  const [toast, setToast] = useState('');
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flash = (m: string) => {
    setToast(m);
    if (toastT.current) clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(''), 1600);
  };
  const lastTap = useRef({ at: 0, i: -1 });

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
      const away = AppState.currentState !== 'active' || Date.now() - touched.current > IDLE_MS || preparingRef.current;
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

  if (!book || !ebookId) {
    return <View style={[s.root, s.center]}><T>Kitob topilmadi.</T><Button kind="ghost" label="Orqaga" onPress={() => router.back()} /></View>;
  }
  if (err) {
    return (
      <View style={[s.root, s.center, { padding: PAD, gap: 12 }]}>
        <T color={C.red}>{err}</T>
        <Button label="Qayta urinish" onPress={() => load()} />
        <Button kind="ghost" label="Orqaga" onPress={() => router.back()} />
      </View>
    );
  }
  if (srv) {
    const share = srv.total ? srv.done / srv.total : 0;
    const left = Math.max(1, Math.ceil(((srv.total - srv.done) / 3) * 30 / 60));   // ~30 s har 3 qismga
    return (
      <View style={[s.root, s.center, { padding: PAD + 8, gap: 16, paddingTop: insets.top }]}>
        <T bold size={20} style={{ textAlign: 'center' }}>Server kitobni tayyorlamoqda</T>
        <T dim style={{ textAlign: 'center' }}>
          Server matnni qismlarga bo'lib, har biridagi ot va fe'llarni belgilayapti. Bu serverda bir marta qilinadi —
          ilovani yopsangiz ham davom etadi. Tayyor bo'lishi bilan kitob telefonga bir marta yuklanadi.
        </T>
        <View style={[s.track, { alignSelf: 'stretch', height: 8, borderRadius: 4 }]}>
          <View style={[s.fill, { height: 8, borderRadius: 4, width: `${Math.round(share * 100)}%` }]} />
        </View>
        <T>{srv.total ? `${srv.done}/${srv.total} qism · ${Math.round(share * 100)}%` : 'Matn yuklanmoqda…'}{srv.running && srv.total ? ` · ~${left} daq` : ''}</T>
        {srv.running && <ActivityIndicator color={C.green} />}
        {!!srv.error && <T color={C.red} style={{ textAlign: 'center' }}>Serverda xato: {srv.error} — server qayta urinadi.</T>}
        {oldText && <Button kind="ghost" label="Hozircha so'zlarsiz o'qish" onPress={() => open(oldText)} />}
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
  // ── So'z kartochkasi ──
  const openCard = (g: Gloss, sentence: string, surface: string, para?: { i: number; text: string }) => {
    touch();
    const it = lookup(g);
    const id = it?.id ?? bookWordId(g.l);
    const stt = vocab?.states[id];
    const data: CardData = {
      id, word: it?.word ?? g.l, ipa: it?.ipa ?? g.ipa, pos: g.pos, tr: it?.translation ?? g.tr,
      example: it?.example, sentence: sentence.trim(), surface,
      base: it ? BASES.find((b) => b.id === it.base)?.title ?? it.base : null,
      status: stt ? STATUS_UI[decay(stt).st].label : undefined,
      para: para?.text,
    };
    const fresh: CardData | null = it ? null : data;
    setSel(null);
    setCard({ ...data, fresh, g });
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 280, useNativeDriver: true }).start();
    say(id, 'w', data.word);
  };
  const closeCard = () => {
    touch();
    Animated.timing(anim, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setCard(null));
  };
  const rate = (status: 'easy' | 'hard') => {
    if (!card) return;
    const w = card.fresh ? { id: card.id, word: card.word, ipa: card.ipa, translation: card.tr, example: card.sentence, deck: 'book' } : null;
    markBookWord(w, card.id, status);
    flash(status === 'easy' ? `✓ ${card.word} — bilaman` : `+ ${card.word} — takrorlashga qo'shildi`);
    closeCard();
  };

  // ── Gapni tanlash, iqtibos ──
  const quote = (t: string) => {
    saveQuote({ text: t.trim(), author: text.quoteAuthor ?? book.author ?? '', bookId: book.id, tags: [ebookId] });
    flash('❝ Iqtibos saqlandi');
  };
  const onBlockTap = (b: EBlock, i: number) => {
    touch();
    const now = Date.now();
    if (now - lastTap.current.at < 320 && lastTap.current.i === i) {
      lastTap.current = { at: 0, i: -1 };
      quote(b.t);
    } else lastTap.current = { at: now, i };
  };
  const isTr = !!jobOfEbook(ebookId);
  /** Tarjimani tuzatish: serverga yoziladi, telefondagi nusxa ham yangilanadi. */
  const applyFix = async (bi: number, fix: string) => {
    const b = part.blocks[bi];
    const job = jobOfEbook(ebookId);
    if (!job || b.s === undefined) return;
    await saveFix(job, b.s, fix);
    if (!fix) {
      // asliga qaytarish: Gemini tarjimasi serverda — matn qayta yuklanadi (o'qish joyi saqlanadi)
      setText(await downloadTranslation(await getJob(job)));
    } else {
      const next = { ...text };
      const blk = next.chapters[st.pos.c].parts[st.pos.p].blocks[bi];
      blk.t = fix; blk.x = 1;
      await saveText(next);
      setText(next);
    }
    flash(fix ? '✓ Tuzatish saqlandi' : 'Tuzatish olib tashlandi');
  };
  const anyOpen = !!card || !!sel;
  const closeAll = () => { if (card) closeCard(); setSel(null); };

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
      {isTr && (
        <View style={s.seg}>
          {([['tr', 'Tarjima'], ['o', 'Asli'], ['both', 'Ikkalasi']] as const).map(([k, l]) => (
            <Pressable key={k} onPress={() => setShow(k)} style={[s.segBtn, show === k && s.segOn]}>
              <T size={13} bold={show === k} color={show === k ? C.text : C.dim}>{l}</T>
            </Pressable>
          ))}
        </View>
      )}

      {other && <T dim size={12} style={{ paddingHorizontal: PAD }}>Boshqa kitob taymeri ishlayapti — bu o'qish vaqti hisoblanmaydi.</T>}

      <Animated.View style={{ flex: 1, opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.22] }),
        transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) }] }}>
      <ScrollView ref={scroll} onScroll={onScroll} scrollEventThrottle={100} onTouchStart={touch}
        onScrollEndDrag={savePlace} onMomentumScrollEnd={savePlace}
        contentContainerStyle={{ paddingHorizontal: PAD + 6, paddingTop: 18, paddingBottom: 40, gap: font * 0.75 }}>
        {st.pos.p === 0 && <Text style={[s.chTitle, { fontFamily: family }]}>{ch.title}</Text>}
        {st.pos.p === 0 && ch.notes && <ChapterNotesCard notes={ch.notes} />}
        {part.blocks.map((b0, i) => {
          const b = isTr && show === 'o' && b0.o ? { ...b0, t: b0.o } : b0;
          return (
          <View key={`${key}-${i}`} onLayout={(e) => { ys.current[i] = e.nativeEvent.layout.y; }}>
            {isTr && b0.f && !b0.x ? <View style={s.flagDot} /> : null}
            <Text selectable={false} onPress={() => onBlockTap(b, i)} suppressHighlighting style={[
              { color: C.text, fontSize: font, lineHeight: font * 1.6, fontFamily: family },
              b.k === 'h' && { fontWeight: '700', fontSize: font + 2, marginTop: font * 0.6 },
              b.k === 'q' && s.quote,
              b.k === 'li' && { paddingLeft: 12 },
            ]}>
              {b.k === 'li' ? '•  ' : ''}
              {tokenize(b.t, glossBy).map((sent, j) => {
                const sentence = sent.map((x) => x.t).join('');
                return (
                  <Text key={j} suppressHighlighting
                    onLongPress={() => { touch(); if (card) closeCard(); setSel({ i, j, text: sentence }); }}
                    style={sel?.i === i && sel.j === j ? { backgroundColor: C.goldSoft } : undefined}>
                    {sent.map((tk, k) => {
                      if (!tk.g) return tk.t;
                      // Ot/fe'l (bilmaganingiz) — qalin, bosilsa kartochka. Har qanday so'z — bosib turilsa tarjima.
                      const bold = isStudy(tk.g) && b.k !== 'h' && !isKnown(tk.g);
                      return (
                        <Text key={k} suppressHighlighting style={bold ? s.word : undefined}
                          onPress={bold ? () => openCard(tk.g!, sentence, tk.t, { i, text: b.t }) : undefined}
                          onLongPress={() => openCard(tk.g!, sentence, tk.t, { i, text: b.t })}>{tk.t}</Text>
                      );
                    })}
                  </Text>
                );
              })}
            </Text>
            {isTr && show === 'both' && b0.o ? (
              <Text style={{ color: C.dim, fontSize: font - 3, lineHeight: (font - 3) * 1.5, marginTop: 4, fontFamily: family }}>{b0.o}</Text>
            ) : null}
          </View>
          );
        })}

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
      </Animated.View>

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

      {/* Kartochka yoki tanlov ochiq: tashqariga bitta teginish — faqat yopadi */}
      {anyOpen && <Pressable style={StyleSheet.absoluteFill} onPress={closeAll} />}

      {card && (
        <WordSheet card={card} anim={anim} bottom={insets.bottom} onClose={closeCard}
          onKnow={() => rate('easy')} onLearn={() => rate('hard')}
          onQuote={(t) => { quote(t); closeCard(); }}
          onAsk={(t) => { closeCard(); discuss(t.trim()); }} />
      )}

      {sel && (
        <View style={[s.selBar, { paddingBottom: insets.bottom + 10 }]}>
          <T dim size={13} lines={2}>{sel.text.trim()}</T>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Pressable style={s.selBtn} onPress={() => { quote(sel.text); setSel(null); }}><T size={14}>❝ Gapni saqlash</T></Pressable>
            <Pressable style={s.selBtn} onPress={() => { quote(part.blocks[sel.i].t); setSel(null); }}><T size={14}>❝ Xatboshini</T></Pressable>
            <Pressable style={s.selBtn} onPress={() => { addMark(sel.i); flash('🔖 Belgi qo\'yildi'); setSel(null); }}><T size={14}>🔖 Belgi</T></Pressable>
            <Pressable style={s.selBtn} onPress={() => { const t = sel.text; setSel(null); discuss(t.trim()); }}><T size={14}>💬 Ustozdan so'rash</T></Pressable>
            {isTr && part.blocks[sel.i]?.o !== undefined && (
              <Pressable style={[s.selBtn, { borderColor: C.gold }]} onPress={() => { setFixIdx(sel.i); setSel(null); }}>
                <T size={14} color={C.gold}>🔤 Asli · tuzatish</T>
              </Pressable>
            )}
          </View>
        </View>
      )}

      {fixIdx !== null && part.blocks[fixIdx] && (
        <FixSheet orig={part.blocks[fixIdx].o ?? ''} text={part.blocks[fixIdx].t} fixed={!!part.blocks[fixIdx].x}
          flag={part.blocks[fixIdx].x ? null : part.blocks[fixIdx].f} bottom={insets.bottom}
          onClose={() => setFixIdx(null)} onSave={(fix) => applyFix(fixIdx, fix)} />
      )}

      {!!toast && <View pointerEvents="none" style={[s.toast, { top: insets.top + 56 }]}><T size={13} color={C.onAccent} bold>{toast}</T></View>}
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
  word: { fontWeight: '700', textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: C.green },
  selBar: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 10, padding: PAD, backgroundColor: C.card,
    borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: C.cardBorder },
  selBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: C.bg, borderWidth: 1, borderColor: C.cardBorder },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: C.gold, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14 },
  quote: { borderLeftWidth: 3, borderLeftColor: C.green, paddingLeft: 12, fontStyle: 'italic' },
  endCard: { marginTop: 24, gap: 10, padding: 14, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  input: { color: C.text, fontSize: 16, padding: 12, minHeight: 80, borderRadius: 12, backgroundColor: C.codeBg,
    borderWidth: 1, borderColor: C.cardBorder, textAlignVertical: 'top' },
  bottom: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, paddingTop: 8, gap: 8,
    borderTopWidth: 1, borderTopColor: C.cardBorder, backgroundColor: C.bg },
  nav: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  seg: { flexDirection: 'row', gap: 4, marginHorizontal: PAD, marginVertical: 6, padding: 3, borderRadius: 18, backgroundColor: C.card },
  segBtn: { flex: 1, height: 32, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.surface2 },
  flagDot: { position: 'absolute', left: -12, top: 12, width: 6, height: 6, borderRadius: 3, backgroundColor: '#E59A7A' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
});
