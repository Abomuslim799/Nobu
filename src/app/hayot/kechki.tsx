/**
 * Kechki tahlil — bugun nima bo'ldi / nima to'sqinlik qildi (ixtiyoriy) + ertangi 3 ta ish.
 *   Soat 12:00 gacha ochilsa — BUGUN uchun tanlanadi (kechqurun unutilgan bo'lsa).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { dayKey } from '@/core/date';
import { C } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { AREAS, addDays, hasLife, uid, type Top as TopItem } from '@/features/life/model';
import { life, useLife } from '@/features/life/store';
import { Box, Btn, L, Top } from '@/features/life/parts';
import { Dot } from '@/features/life/ui';
import { mental, setMood } from '@/features/health/mental';

export default function Kechki() {
  const l = useLife();
  const mt = mental.useStore();
  const p = useLocalSearchParams<{ day?: string }>();
  const today = dayKey();
  const target = p.day ?? (new Date().getHours() < 12 ? today : addDays(today, 1));
  const review = target <= today ? addDays(target, -1) : today;
  const [what, setWhat] = useState('');
  const [block, setBlock] = useState('');
  const [pick, setPick] = useState<TopItem[]>([]);
  const [one, setOne] = useState('');
  const [inited, setInited] = useState(false);
  const [shukr, setShukr] = useState<string | null>(null);

  useEffect(() => {
    if (!l || inited) return;
    setWhat(l.days[review]?.what ?? ''); setBlock(l.days[review]?.block ?? '');
    setPick((l.days[target]?.top ?? []).map((t) => ({ ...t })));
    setInited(true);
  }, [l, inited, review, target]);

  const left = useMemo(() => (l?.days[review]?.top ?? []).filter((t) => !t.done), [l, review]);
  if (!l) return <Screen><Top title="Kechki tahlil" /></Screen>;

  const has = (title: string) => pick.some((x) => x.title === title);
  const add = (t: Omit<TopItem, 'id' | 'done'>) => { if (pick.length < 3 && !has(t.title)) setPick([...pick, { ...t, id: uid(), done: false }]); };
  const move = (i: number) => { if (i > 0) { const n = [...pick]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setPick(n); } };
  const ok = pick.length > 0;
  const life_ = hasLife(l, pick);
  const save = () => {
    if (pick.length || l.days[target]?.top.length) life.setTop(target, pick);
    if (what.trim() || block.trim()) life.setNotes(review, what.trim(), block.trim());
    if (shukr !== null) setMood(review, { shukr: shukr.trim() });
    router.back();
  };

  return (
    <Screen>
      <Top title="Kechki tahlil" sub={target === today ? 'Bugun uchun 3 ta ish' : target < today ? `${target.slice(8)}.${target.slice(5, 7)} uchun 3 ta ish (o'tgan kun)` : 'Ertangi 3 ta ish'} />

      <Box title={review === today ? 'Holat' : 'Kechagi holat'} right="faqat Mental'da ko'rinadi">
        {([['mood', 'Kayfiyat'], ['energy', 'Energiya'], ['stress', 'Stress']] as const).map(([k, t]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[L.txt, { width: 82 }]}>{t}</Text>
            {[1, 2, 3, 4, 5].map((n) => {
              const on = mt?.days[review]?.[k] === n;
              return (
                <Pressable key={n} onPress={() => setMood(review, { [k]: n })} style={[L.seg, { minHeight: 40 }, on && L.segOn]} accessibilityLabel={`${t} ${n}`}>
                  <Text style={[L.segT, on && { color: C.text, fontWeight: '700' }]}>{n}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
        <Text style={L.dim}>1 — past · 5 — yuqori (stressda 5 — juda kuchli)</Text>
        <TextInput value={shukr ?? mt?.days[review]?.shukr ?? ''} onChangeText={setShukr} placeholder="Bugun nima uchun shukr qilaman?" placeholderTextColor={C.dim} style={L.input} />
      </Box>

      <Box title={review === today ? 'Bugun' : 'Kecha'} right="ixtiyoriy">
        <TextInput value={what} onChangeText={setWhat} placeholder="Nima bo'ldi?" placeholderTextColor={C.dim} style={L.input} multiline />
        <TextInput value={block} onChangeText={setBlock} placeholder="Nima to'sqinlik qildi?" placeholderTextColor={C.dim} style={L.input} multiline />
      </Box>

      <Box title={target === today ? 'Bugungi 3 ta' : target < today ? '3 ta vazifa' : 'Ertangi 3 ta'} right={`${pick.length}/3 · tartib = ketma-ketlik`}>
        {pick.map((t, i) => {
          const a = t.act ? l.acts.find((x) => x.id === t.act) : undefined;
          return (
            <View key={t.id} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pressable onPress={() => move(i)} hitSlop={6} accessibilityLabel="Yuqoriga" style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: C.bg, fontWeight: '700' }}>{i + 1}</Text>
              </Pressable>
              {a ? <Dot area={a.area} /> : null}
              <Text style={[L.txt, { flex: 1 }]}>{t.title}</Text>
              <Pressable onPress={() => setPick(pick.filter((x) => x.id !== t.id))} hitSlop={10} accessibilityLabel="Olib tashlash"><Text style={{ color: C.dim, fontSize: 20 }}>×</Text></Pressable>
            </View>
          );
        })}
        {pick.length > 1 ? <Text style={L.dim}>Raqamni bossangiz — bir pog'ona yuqoriga</Text> : null}

        {pick.length < 3 && (
          <>
            {left.length > 0 && <Text style={L.dim}>Qolgan edi:</Text>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {left.filter((t) => !has(t.title)).map((t) => (
                <Pressable key={'l' + t.id} onPress={() => add({ title: t.title, act: t.act })} style={[L.chip, { borderColor: C.gold }]}><Text style={L.txt}>↻ {t.title}</Text></Pressable>
              ))}
              {AREAS.flatMap((ar) => l.acts.filter((a) => a.area === ar.id && !a.hidden && !has(a.title))).map((a) => (
                <Pressable key={a.id} onPress={() => add({ title: a.title, act: a.id })} style={L.chip}><Dot area={a.area} size={8} /><Text style={L.txt}>{a.title}</Text></Pressable>
              ))}
            </View>
            <TextInput value={one} onChangeText={setOne} onSubmitEditing={() => { if (one.trim()) { add({ title: one.trim() }); setOne(''); } }} returnKeyType="done"
              placeholder="+ Bir martalik ish (yozib, Enter)" placeholderTextColor={C.dim} style={[L.input, { borderStyle: 'dashed' }]} />
          </>
        )}
      </Box>

      {ok && (
        <View style={{ marginTop: 12, gap: 6, paddingHorizontal: 4 }}>
          <Text style={{ color: life_ ? '#6FBF8E' : C.red, fontSize: 13 }}>{life_ ? '✓ Kamida bittasi ishdan tashqari' : '⚠ Hammasi ish — bittasini Oila, Sog\'liq yoki O\'sishdan qo\'ying'}</Text>
          <Text style={L.dim}>{l.workEnd} dan keyin ish — faqat shu 3 tada bo'lsa</Text>
        </View>
      )}
      <Btn label={ok ? 'Saqlash' : "Saqlash (3 ta ishsiz)"} onPress={save} />
    </Screen>
  );
}
