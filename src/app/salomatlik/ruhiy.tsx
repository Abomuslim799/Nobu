/**
 * Ruhiy (Psyche) — shaxsiy: namoz, oyat, hadis/duo/ism, zikr, qazo, Qur'on/ilm vaqti.
 *   Bu yerdagi hech narsa Bugun, Hafta yoki vidjetga chiqmaydi.
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { dayKey } from '@/core/date';
import { C } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { PRAYERS, QAZO } from '@/features/health/model';
import { TodayItems } from '@/features/health/items';
import { OyatCard } from '@/features/health/oyat';
import { psyDay, psyche } from '@/features/health/store';
import { addDays, fmtMin, weekOf } from '@/features/life/model';
import { Box, L, Top } from '@/features/life/parts';

export default function Ruhiy() {
  const p = psyche.useStore();
  const today = dayKey();
  const [zt, setZt] = useState<string | null>(null);
  if (!p) return <Screen><Top title="Ruhiy" /></Screen>;
  const d = p.days[today] ?? {};
  const mon = weekOf(today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i)).filter((x) => x <= today);
  const prayedWeek = week.reduce((a, x) => a + PRAYERS.filter((y) => p.days[x]?.prayers?.[y.id]).length, 0);
  const minWeek = week.reduce((a, x) => a + (p.days[x]?.min ?? 0), 0);
  const type = zt ?? p.zikrTypes[0];
  const count = d.zikr?.[type] ?? 0;
  const qTotal = Object.values(p.qazo).reduce((a, c) => a + c, 0);

  return (
    <Screen>
      <Top title="Ruhiy" sub="Shaxsiy — faqat shu yerda ko'rinadi" />

      <Box title="Namoz" right={`hafta: ${prayedWeek}/${week.length * 5}`}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {PRAYERS.map((x) => {
            const on = !!d.prayers?.[x.id];
            return (
              <Pressable key={x.id} onPress={() => { Haptics.selectionAsync().catch(() => {}); psyDay(today, (y) => ({ ...y, prayers: { ...y.prayers, [x.id]: !on } })); }}
                style={{ alignItems: 'center', gap: 6, minWidth: 56 }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={x.title}>
                <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.6, borderColor: on ? C.gold : C.subtle2, backgroundColor: on ? C.gold : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <Text style={{ color: C.bg, fontWeight: '700' }}>✓</Text> : null}
                </View>
                <Text style={[L.dim, on && { color: C.text }]}>{x.title}</Text>
              </Pressable>
            );
          })}
        </View>
      </Box>

      <OyatCard day={today} />
      <TodayItems day={today} />

      <Box title="Zikr" right={`maqsad ${p.zikrTarget}`}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {p.zikrTypes.map((t) => (
            <Pressable key={t} onPress={() => setZt(t)} style={[L.chip, t === type && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
              <Text style={L.txt}>{t}{d.zikr?.[t] ? ` · ${d.zikr[t]}` : ''}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => {
          const n = count + 1;
          Haptics.impactAsync(n % 33 === 0 || n === p.zikrTarget ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          psyDay(today, (y) => ({ ...y, zikr: { ...y.zikr, [type]: n } }));
        }} style={{ alignSelf: 'center', width: 180, height: 180, borderRadius: 90, borderWidth: 2, borderColor: count >= p.zikrTarget ? '#6FBF8E' : C.gold, alignItems: 'center', justifyContent: 'center', marginVertical: 6 }}
          accessibilityRole="button" accessibilityLabel={`${type}, ${count}`}>
          <Text style={{ color: C.text, fontSize: 44, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{count}</Text>
          <Text style={L.dim}>{type}</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
          <Text style={{ color: C.dim, padding: 8 }} onPress={() => count > 0 && psyDay(today, (y) => ({ ...y, zikr: { ...y.zikr, [type]: count - 1 } }))}>−1</Text>
          <Text style={{ color: C.dim, padding: 8 }} onPress={() => psyDay(today, (y) => ({ ...y, zikr: { ...y.zikr, [type]: 0 } }))}>Nolga</Text>
          {[33, 100].map((n) => <Text key={n} style={{ color: p.zikrTarget === n ? C.gold : C.dim, padding: 8 }} onPress={() => psyche.set((x) => ({ ...x, zikrTarget: n }))}>maqsad {n}</Text>)}
        </View>
      </Box>

      <Box title="Qazo" right={`jami ${qTotal}`}>
        {QAZO.map((x) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
            <Text style={[L.txt, { flex: 1 }]}>{x.title}</Text>
            <Pressable onPress={() => p.qazo[x.id] > 0 && psyche.set((y) => ({ ...y, qazo: { ...y.qazo, [x.id]: y.qazo[x.id] - 1 } }))} style={[L.chip, { width: 52, justifyContent: 'center' }]} accessibilityLabel={`${x.title} qazosi o'qildi`}>
              <Text style={L.txt}>−1</Text>
            </Pressable>
            <Text style={{ color: C.text, fontSize: 18, fontWeight: '700', width: 48, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{p.qazo[x.id]}</Text>
            <Pressable onPress={() => psyche.set((y) => ({ ...y, qazo: { ...y.qazo, [x.id]: y.qazo[x.id] + 1 } }))} style={[L.chip, { width: 52, justifyContent: 'center' }]} accessibilityLabel={`${x.title} qazosi qo'shish`}>
              <Text style={L.txt}>+1</Text>
            </Pressable>
          </View>
        ))}
        <Text style={L.dim}>−1 — qazo o'qildi · +1 — qazo qoldi</Text>
      </Box>

      <Box title="Qur'on va ilm vaqti" right={`hafta: ${fmtMin(minWeek)}`}>
        <TimerRow day={today} />
      </Box>
    </Screen>
  );
}

function TimerRow({ day }: { day: string }) {
  const p = psyche.useStore();
  const [, tick] = useState(0);
  useEffect(() => { if (!p?.timer) return; const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, [p?.timer]);
  if (!p) return null;
  const today = p.days[day]?.min ?? 0;
  if (p.timer) {
    const sec = Math.floor((Date.now() - p.timer) / 1000);
    return (
      <Pressable onPress={() => { const m = Math.max(1, Math.round(sec / 60)); psyche.set((x) => ({ ...x, timer: undefined })); psyDay(day, (d) => ({ ...d, min: (d.min ?? 0) + m })); }}
        style={{ height: 52, borderRadius: 26, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: C.bg, fontSize: 16, fontWeight: '700' }}>■ To'xtatish · {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Pressable onPress={() => psyche.set((x) => ({ ...x, timer: Date.now() }))} style={[L.chip, { justifyContent: 'center', borderColor: C.gold }]}>
        <Text style={{ color: C.gold, fontWeight: '700' }}>▶ Boshlash</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[10, 15, 30].map((m) => (
          <Pressable key={m} onPress={() => psyDay(day, (d) => ({ ...d, min: (d.min ?? 0) + m }))} style={[L.seg]}><Text style={L.segT}>+{m}</Text></Pressable>
        ))}
      </View>
      <Text style={L.dim}>Bugun: {fmtMin(today)} — faqat shu yerda hisoblanadi</Text>
    </View>
  );
}
