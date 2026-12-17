/**
 * day-marks.tsx — Bugun sahifasidagi tez belgilar (tanlangan kun uchun, o'tgan kunlar ham):
 *   5 vaqt namoz · uyqu (yotish/turish ±15, sifat) · holat (kayfiyat/energiya/stress). Bitta bosish — saqlanadi.
 */
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { mental, setMood } from '@/features/health/mental';
import { PRAYERS, shiftTime, sleepMin, type Sleep } from '@/features/health/model';
import { body, markPrayer, psyche } from '@/features/health/store';
import { fmtMin } from '@/features/life/model';

export function DayMarks({ day }: { day: string }) {
  const p = psyche.useStore(), b = body.useStore(), m = mental.useStore();
  if (!p || !b || !m) return null;
  const pr = p.days[day]?.prayers ?? {};
  const prev = Object.keys(b.sleep).filter((d) => d < day).sort().pop();
  const sl: Sleep = b.sleep[day] ?? { ...(prev ? b.sleep[prev] : { bed: '23:00', wake: '06:30' }), q: undefined };
  const saved = !!b.sleep[day];
  const setSleep = (x: Sleep) => body.set((v) => ({ ...v, sleep: { ...v.sleep, [day]: x } }));
  const mood = m.days[day] ?? {};
  const tap = () => Haptics.selectionAsync().catch(() => {});

  return (
    <View style={s.card}>
      <View style={s.head}><Text style={s.h2}>Kun belgilari</Text><Text style={s.dim}>bosish — saqlanadi</Text></View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {PRAYERS.map((x) => {
          const on = !!pr[x.id];
          return (
            <Pressable key={x.id} hitSlop={4} onPress={() => { tap(); markPrayer(day, x.id, !on); }} style={{ alignItems: 'center', gap: 4, minWidth: 54 }}
              accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={x.title}>
              <View style={[s.dot, on && s.dotOn]}>{on ? <Text style={{ color: C.bg, fontWeight: '700' }}>✓</Text> : null}</View>
              <Text style={[s.dim, on && { color: C.text }]}>{x.title}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={s.sep} />
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[s.lbl, { flex: 1 }]}>Uyqu{saved ? ` · ${fmtMin(sleepMin(sl))}` : ''}</Text>
          {(['bed', 'wake'] as const).map((k) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Pressable onPress={() => setSleep({ ...sl, [k]: shiftTime(sl[k], -15) })} hitSlop={6} style={s.mini} accessibilityLabel={`${k === 'bed' ? 'Yotish' : 'Turish'} 15 daqiqa oldin`}><Text style={s.miniT}>−</Text></Pressable>
              <Text style={[s.time, !saved && { color: C.dim }]}>{sl[k]}</Text>
              <Pressable onPress={() => setSleep({ ...sl, [k]: shiftTime(sl[k], 15) })} hitSlop={6} style={s.mini} accessibilityLabel={`${k === 'bed' ? 'Yotish' : 'Turish'} 15 daqiqa keyin`}><Text style={s.miniT}>+</Text></Pressable>
            </View>
          ))}
        </View>
        <Scale label="Uyqu sifati" hint="1 yomon · 5 a'lo" value={b.sleep[day]?.q} onPick={(q) => { tap(); setSleep({ ...sl, q }); }} />
      </View>

      <View style={s.sep} />
      <View style={{ gap: 8 }}>
        <Scale label="Kayfiyat" hint="1 yomon · 5 a'lo" value={mood.mood} onPick={(n) => { tap(); setMood(day, { mood: n }); }} />
        <Scale label="Energiya" hint="1 holsiz · 5 tetik" value={mood.energy} onPick={(n) => { tap(); setMood(day, { energy: n }); }} />
        <Scale label="Stress" hint="1 yo'q · 5 juda kuchli" value={mood.stress} onPick={(n) => { tap(); setMood(day, { stress: n }); }} />
      </View>
    </View>
  );
}

function Scale({ label, value, onPick, hint }: { label: string; value?: number; onPick: (n: number) => void; hint?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={{ width: 92 }}><Text style={s.lbl}>{label}</Text>{hint ? <Text style={[s.dim, { fontSize: 10 }]}>{hint}</Text> : null}</View>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => onPick(n)} style={[s.num, value === n && s.numOn]} accessibilityLabel={`${label} ${n}`}>
          <Text style={[s.numT, value === n && { color: C.text, fontFamily: FONT_UI.b }]}>{n}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 16, padding: 16, gap: 12, marginTop: 12 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  h2: { fontFamily: FONT_INSCR, fontSize: 22, color: C.text },
  dim: { color: C.dim, fontSize: 12, fontFamily: FONT_UI.r },
  lbl: { color: C.text, fontSize: 14, fontFamily: FONT_UI.r },
  sep: { height: 1, backgroundColor: C.cardBorder },
  dot: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.6, borderColor: C.subtle2, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: C.gold, borderColor: C.gold },
  mini: { width: 28, height: 32, borderRadius: 8, borderWidth: 1, borderColor: C.cardBorder, alignItems: 'center', justifyContent: 'center' },
  miniT: { color: C.text, fontSize: 16 },
  time: { color: C.text, fontSize: 15, fontFamily: FONT_UI.b, width: 48, textAlign: 'center', fontVariant: ['tabular-nums'] },
  num: { flex: 1, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.cardBorder, alignItems: 'center', justifyContent: 'center' },
  numOn: { borderColor: C.gold, backgroundColor: C.goldSoft },
  numT: { color: C.dim, fontSize: 14, fontFamily: FONT_UI.r },
});
