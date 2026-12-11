/**
 * Kutubxona — kitoblar (o'qish vaqti + tahlillar) va iqtiboslar.
 * Kitoblar Mutolaa'da o'qiladi; Nobu vaqtni va "nimani tushundim"ni saqlaydi.
 */

import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { useProgress } from '@/store';
import { Button, Card, Screen, T } from '@/core/ui/kit';
import { Carousel, enter, GrowBar, Head, Hero, Icon, LX, Sec, Tap, Tile } from '@/core/ui/lux';
import Animated from 'react-native-reanimated';
import { QuoteCard } from '@/features/library/quote-card';
import { EBOOKS, type EbookInfo } from '@/features/library/ebook';
import { serverBooks } from '@/features/library/gloss';

type Tab = 'books' | 'quotes';

export default function Library() {
  const [tab, setTab] = useState<Tab>('books');
  return (
    <Screen>
      <Head title="Kutubxona" sub="Kitoblar va iqtiboslar" />
      <View style={s.segment}>
        {(['books', 'quotes'] as Tab[]).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[s.segBtn, tab === t && s.segOn]}>
            <Text style={[s.segText, tab === t && { color: C.text }]}>{t === 'books' ? 'Kitoblar' : 'Iqtiboslar'}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'books' ? <Books /> : <Quotes />}
    </Screen>
  );
}

const COVER = 116;
const COVER_C = ['#7DB8C9', '#E59A7A', '#C9C3B6', '#8FC79A'];

function Books() {
  const { data, todayRead, saveBook } = useProgress();
  // Kitoblar ro'yxati serverdan (serverga yangi kitob qo'shilsa — shu yerda o'zi chiqadi)
  const [catalog, setCatalog] = useState<Record<string, EbookInfo>>(EBOOKS);
  useEffect(() => {
    serverBooks().then((list) => setCatalog((c) => ({ ...c, ...Object.fromEntries(list.map((b) => [b.id, { id: b.id, title: b.title, author: b.author, lang: b.lang }])) })))
      .catch(() => {});
  }, []);
  const missing = Object.values(catalog).filter((e) => !data.books.some((b) => b.ebook === e.id));
  const addEbook = (id: string) => {
    const e = catalog[id];
    const bookId = saveBook({ title: e.title, author: e.author, lang: e.lang, ebook: e.id });
    router.push(`/library/book/${bookId}`);
  };
  const goal = data.settings.readGoal;
  const active = data.activeRead && data.books.find((b) => b.id === data.activeRead!.bookId);
  const minutesOf = (id: string) => data.sessions.filter((x) => x.bookId === id).reduce((a, x) => a + x.minutes, 0);
  const notesOf = (id: string) => data.sessions.filter((x) => x.bookId === id).length;
  // Asosiy karta: hozir o'qilayotgan, bo'lmasa tugatilmagan ilova ichidagi kitob
  const main = active || data.books.find((b) => b.ebook && !b.finished);
  const rest = data.books.filter((b) => b.id !== main?.id);

  return (
    <>
      <Animated.View entering={enter(1)}>
        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={LX.dim}>Bugun o'qildi</Text>
            <Text style={LX.value}>{todayRead} <Text style={LX.dim}>/ {goal} daq</Text></Text>
          </View>
          <GrowBar value={goal ? todayRead / goal : 0} color={todayRead >= goal ? C.good : C.gold} />
          <Text style={[LX.dim, { fontSize: 11 }]}>Sessiya 5 daqiqadan oshsa va tahlil yozilsa hisoblanadi.</Text>
        </Card>
      </Animated.View>

      {main ? (
        <Animated.View entering={enter(2)}>
          <Hero onPress={() => router.push(`/library/book/${main.id}`)} label={`${main.title} — davom etish`}>
            <Text style={[LX.kicker, active && { color: C.good }]}>{active ? "HOZIR O'QILMOQDA" : main.ebook ? 'ILOVA ICHIDA' : 'DAVOM ETISH'}</Text>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View style={s.cover}><Text style={{ color: C.gold, fontFamily: FONT_INSCR, fontSize: 28 }}>{main.title.trim()[0] ?? '·'}</Text></View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: C.text, fontFamily: FONT_INSCR, fontSize: 20, lineHeight: 24 }} numberOfLines={3}>{main.title}</Text>
                <Text style={LX.dim} numberOfLines={1}>{main.author}</Text>
              </View>
            </View>
            <GrowBar value={main.progress} height={6} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={LX.dim}>{Math.round(main.progress * 100)}% · {minutesOf(main.id)} daq</Text>
              <Text style={LX.dim}>{notesOf(main.id)} ta tahlil</Text>
            </View>
            <View style={[LX.cta, { marginTop: 4 }]}><Text style={LX.ctaText}>{active ? 'Tugatish va tahlil' : 'Davom etish'}</Text></View>
          </Hero>
        </Animated.View>
      ) : null}

      <Animated.View entering={enter(3)}>
        <Tile onPress={() => router.push('/library/tarjima')} label="PDF tarjima" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={LX.iconBox}><Icon name="translate" color={C.gold} size={22} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={LX.value}>PDF tarjima</Text>
            <Text style={LX.dim}>Kitobni istalgan tilga — yangi PDF yoki shu yerda o'qish</Text>
          </View>
          <Icon name="chevron" color={C.dim} size={18} />
        </Tile>
      </Animated.View>

      {missing.map((e, i) => (
        <Animated.View key={e.id} entering={enter(3 + i)}>
          <Tile onPress={() => addEbook(e.id)} style={{ borderColor: C.goldSoft }} label={`${e.title} — qo'shish`}>
            <Text style={[LX.label, { color: C.gold }]}>Ilova ichida o'qish · EN</Text>
            <Text style={LX.value}>{e.title}</Text>
            <Text style={LX.dim}>{e.author} · qismlarga bo'lingan, belgi, vaqt va Ustoz bilan muhokama. Qo'shish uchun bosing.</Text>
          </Tile>
        </Animated.View>
      ))}

      <Animated.View entering={enter(4)} style={{ gap: 10 }}>
        <Sec title="Kitoblarim" right="＋ Qo'shish" onRight={() => router.push('/library/book/new')} />
        {data.books.length === 0 && <T dim>Hozircha kitob yo'q. Mutolaa'da o'qiyotgan kitobingizni qo'shing.</T>}
        {rest.length > 0 && (
          <Carousel item={COVER} dots={rest.length > 2}>
            {rest.map((b, i) => {
              const col = b.finished ? C.good : COVER_C[i % COVER_C.length];
              return (
                <Tap key={b.id} onPress={() => router.push(`/library/book/${b.id}`)} style={{ width: COVER, gap: 8 }} label={b.title}>
                  <View style={[s.spine, { borderLeftColor: col }]}>
                    <Text style={{ color: C.text, fontFamily: FONT_INSCR, fontSize: 16, lineHeight: 19 }} numberOfLines={5}>{b.title}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      {b.finished ? <Icon name="check" color={col} size={14} /> : null}
                      <Text style={{ color: col, fontSize: 12, fontFamily: FONT_UI.b }}>{Math.round(b.progress * 100)}%</Text>
                    </View>
                  </View>
                  <Text style={[LX.dim, { lineHeight: 16 }]} numberOfLines={2}>{b.author}{'\n'}{notesOf(b.id)} ta tahlil</Text>
                </Tap>
              );
            })}
          </Carousel>
        )}
      </Animated.View>
    </>
  );
}

function Quotes() {
  const { data, saveQuote } = useProgress();
  const [query, setQuery] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [tag, setTag] = useState<string | null>(null);

  const tags = useMemo(() => [...new Set(data.quotes.flatMap((q) => q.tags))].sort(), [data.quotes]);
  const bookTitle = (id?: string) => data.books.find((b) => b.id === id)?.title;
  const list = data.quotes.filter((q) => {
    const hay = `${q.text} ${q.author} ${bookTitle(q.bookId) ?? ''}`.toLowerCase();
    return (!onlyFav || q.fav) && (!tag || q.tags.includes(tag)) && hay.includes(query.toLowerCase());
  });

  return (
    <>
      <Button label="＋ Iqtibos qo'shish" onPress={() => router.push('/library/quote/new')} />
      <TextInput style={s.search} placeholder="Qidirish: matn, muallif, kitob" placeholderTextColor={C.dim}
        value={query} onChangeText={setQuery} />
      <View style={s.chips}>
        <Chip on={onlyFav} label="★ Sevimli" onPress={() => setOnlyFav(!onlyFav)} />
        {tags.map((t) => <Chip key={t} on={tag === t} label={`#${t}`} onPress={() => setTag(tag === t ? null : t)} />)}
      </View>
      {list.length === 0 && <T dim>{data.quotes.length ? 'Mos iqtibos topilmadi.' : "Hozircha iqtibos yo'q."}</T>}
      {list.map((q) => <QuoteCard key={q.id} q={q} book={bookTitle(q.bookId)}
        onFav={() => saveQuote({ ...q, fav: !q.fav })} />)}
    </>
  );
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && { backgroundColor: C.green }]}>
      <Text style={[s.chipText, on && { color: C.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 22, padding: 4, gap: 4, borderWidth: 1, borderColor: C.cardBorder },
  segBtn: { flex: 1, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.surface2 },
  segText: { color: C.dim, fontFamily: FONT_UI.sb, fontSize: 13 },
  cover: { width: 60, height: 84, borderRadius: 8, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  spine: { height: 156, borderRadius: 14, borderTopLeftRadius: 6, borderBottomLeftRadius: 6, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.cardBorder, borderLeftWidth: 6, padding: 10, justifyContent: 'space-between' },
  search: { color: C.text, padding: 12, borderRadius: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: C.card },
  chipText: { color: C.text, fontSize: 13, fontWeight: '600' },
});
