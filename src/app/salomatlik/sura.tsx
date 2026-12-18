/**
 * Sura — tinglash sahifasi: sura haqida ma'lumot, butun matn (arabcha + Shayx tarjimasi),
 *   o'qilayotgan oyat yoritiladi va ekran o'zi suriladi; oyatni bossangiz — o'sha joydan. Pastda pleyer.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { cyr2lat } from '@/features/health/model';
import { loadChapter, suraInfo, type SuraInfo, type Verse } from '@/features/health/quran';
import { suraPlayer, useSura } from '@/features/health/sura-player';
import { psyche } from '@/features/health/store';
import { L } from '@/features/life/parts';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function Sura() {
  const p = useLocalSearchParams<{ s?: string }>();
  const pl = useSura();
  const ps = psyche.useStore();
  const n = p.s ? +p.s : pl.sura;
  const [verses, setVerses] = useState<Verse[] | null>(null);
  const [info, setInfo] = useState<SuraInfo | null>(null);
  const [err, setErr] = useState('');
  const list = useRef<FlatList<Verse>>(null);
  const userScroll = useRef(0);
  const { top, bottom } = useSafeAreaInsets();
  const here = pl.sura === n;
  const cur = here ? pl.verse : 0;

  useEffect(() => {
    let live = true;
    setVerses(null); setErr('');
    loadChapter(n).then((c) => live && setVerses(Object.values(c.verses).sort((a, b) => +a.key.split(':')[1] - +b.key.split(':')[1])))
      .catch((e) => live && setErr(String(e?.message ?? e)));
    suraInfo(n).then((x) => live && setInfo(x));
    return () => { live = false; };
  }, [n]);

  // o'qilayotgan oyatga o'zi suriladi (foydalanuvchi o'zi surgan bo'lsa — 8 soniya kutadi)
  useEffect(() => {
    if (!cur || !verses || Date.now() - userScroll.current < 8000) return;
    list.current?.scrollToIndex({ index: Math.max(0, cur - 1), viewPosition: 0.3, animated: true });
  }, [cur, verses]);

  const latin = ps?.latin ?? true;
  const head = (
    <View style={{ gap: 10, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()} style={L.back} accessibilityLabel="Orqaga"><Text style={{ color: C.text, fontSize: 22, marginTop: -2 }}>‹</Text></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: FONT_INSCR, fontSize: 30, color: C.gold }}>{n}. {info?.name ?? ''}</Text>
          {info?.meaning ? <Text style={L.dim}>{info.meaning}</Text> : null}
        </View>
        {info?.arabic ? <Text style={{ color: C.text, fontSize: 28 }}>{info.arabic}</Text> : null}
      </View>
      <Pressable onPress={() => router.push('/salomatlik/suralar')} style={{ alignSelf: 'flex-start' }}><Text style={{ color: C.gold, fontSize: 13 }}>☰ Suralar ro'yxati</Text></Pressable>
      {info && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip t={info.place === 'madinah' ? 'Madaniy' : 'Makkiy'} />
          <Chip t={`${info.verses} oyat`} />
          <Chip t={`Nozil bo'lish tartibi: ${info.order}`} />
          {info.pages ? <Chip t={`Mushaf: ${info.pages[0]}${info.pages[1] !== info.pages[0] ? `–${info.pages[1]}` : ''}-bet`} /> : null}
        </View>
      )}
      <Pressable onPress={() => psyche.set((x) => ({ ...x, latin: !x.latin }))} style={{ alignSelf: 'flex-start' }}>
        <Text style={{ color: C.gold, fontSize: 13 }}>Tarjima: {latin ? 'Lotincha' : 'Кириллча (asl)'} · almashtirish</Text>
      </Pressable>
      {err ? <Text style={[L.dim, { color: C.red }]} selectable>{err}</Text> : null}
      {!verses && !err ? <ActivityIndicator color={C.gold} /> : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        ref={list}
        data={verses ?? []}
        keyExtractor={(v) => v.key}
        ListHeaderComponent={head}
        contentContainerStyle={{ paddingTop: top + 8, paddingHorizontal: 20, paddingBottom: bottom + 170 }}
        onScrollBeginDrag={() => { userScroll.current = Date.now(); }}
        onScrollToIndexFailed={(e) => setTimeout(() => list.current?.scrollToIndex({ index: e.index, viewPosition: 0.3 }), 300)}
        ListFooterComponent={verses ? <Text style={[L.dim, { marginTop: 12 }]}>Ma'no: Shayx Muhammad Sodiq Muhammad Yusuf tarjimasi · Manba: QuranEnc.com, versiya {verses[0]?.v}</Text> : undefined}
        renderItem={({ item }) => {
          const a = +item.key.split(':')[1];
          const on = a === cur;
          return (
            <Pressable onPress={() => suraPlayer.verse(n, a)} style={{ marginTop: 10, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: on ? C.gold : C.cardBorder, backgroundColor: on ? C.goldSoft : C.card, gap: 8 }}
              accessibilityRole="button" accessibilityHint="Shu oyatdan tinglash">
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: on ? C.gold : C.subtle2, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: on ? C.gold : C.dim, fontSize: 12, fontFamily: FONT_UI.b }}>{a}</Text>
                </View>
                <Text style={{ flex: 1, color: C.text, fontSize: 26, lineHeight: 50, textAlign: 'right', writingDirection: 'rtl' }}>{item.words.map((w) => w.t).join(' ')}</Text>
              </View>
              <Text style={{ color: on ? C.text : C.dim, fontSize: 15, lineHeight: 22, fontFamily: FONT_UI.r }}>{latin ? cyr2lat(item.tr) : item.tr}</Text>
            </Pressable>
          );
        }}
      />

      {/* Pleyer */}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: bottom + 10, padding: 14, borderRadius: 20, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.goldSoft, gap: 10 }}>
        {here && pl.dur > 0 && (
          <View style={{ gap: 4 }}>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: C.subtle2 }}><View style={{ width: `${(pl.pos / pl.dur) * 100}%`, height: 4, borderRadius: 2, backgroundColor: C.gold }} /></View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={L.dim}>{mmss(pl.pos)}{cur ? ` · ${cur}-oyat` : ''}</Text>
              <Text style={L.dim}>{pl.sleepAt ? `uyqu: ${Math.max(0, Math.ceil((pl.sleepAt - Date.now()) / 60000))} daq · ` : ''}{mmss(pl.dur)}</Text>
            </View>
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable onPress={() => router.replace({ pathname: '/salomatlik/sura', params: { s: String(n === 1 ? 114 : n - 1) } })} style={[L.chip, { width: 48, justifyContent: 'center' }]} accessibilityLabel="Oldingi sura"><Text style={L.txt}>‹</Text></Pressable>
          <Pressable onPress={() => (here ? suraPlayer.toggle() : suraPlayer.start(n))} style={{ flex: 1, height: 52, borderRadius: 26, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button">
            {here && pl.loading ? <ActivityIndicator color={C.bg} /> : <Text style={{ color: C.bg, fontSize: 16, fontWeight: '700' }}>{here && pl.playing ? '❚❚  Pauza' : '▶  Tinglash'}</Text>}
          </Pressable>
          <Pressable onPress={() => router.replace({ pathname: '/salomatlik/sura', params: { s: String(n === 114 ? 1 : n + 1) } })} style={[L.chip, { width: 48, justifyContent: 'center' }]} accessibilityLabel="Keyingi sura"><Text style={L.txt}>›</Text></Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {([null, 15, 30, 60] as const).map((m) => (
            <Pressable key={String(m)} onPress={() => suraPlayer.sleep(m)} style={[L.seg, { minHeight: 34 }, m === null && !pl.sleepAt && L.segOn]}>
              <Text style={[L.segT, { fontSize: 12 }]}>{m === null ? 'Taymer yo\'q' : `${m} daq`}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const Chip = ({ t }: { t: string }) => (
  <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: C.cardBorder }}><Text style={{ color: C.dim, fontSize: 12 }}>{t}</Text></View>
);
