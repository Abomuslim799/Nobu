/**
 * Health — Ruhiy (Psyche, shaxsiy), Jismoniy (uyqu, mashq), Mental (muhokamadan keyin).
 *   Namozni shu yerning o'zida bitta bosish bilan belgilash mumkin.
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dayKey } from '@/core/date';
import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { PRAYERS, sleepMin } from '@/features/health/model';
import { body, psyDay, psyche } from '@/features/health/store';
import { mental } from '@/features/health/mental';
import { fmtMin } from '@/features/life/model';

export default function Health() {
  const p = psyche.useStore(), b = body.useStore(), mt = mental.useStore();
  const today = dayKey();
  const mood = mt?.days[today];
  const pd = p?.days[today] ?? {};
  const prayed = PRAYERS.filter((x) => pd.prayers?.[x.id]).length;
  const qazo = p ? Object.values(p.qazo).reduce((a, c) => a + c, 0) : 0;
  const zikr = Object.values(pd.zikr ?? {}).reduce((a, c) => a + c, 0);
  const sl = b?.sleep[today];
  const exMin = (b?.ex ?? []).filter((e) => e.day === today).reduce((a, e) => a + (e.min ?? 0), 0);
  const exN = (b?.ex ?? []).filter((e) => e.day === today).length;

  return (
    <Screen>
      <Text style={s.h1}>Health</Text>

      <Pressable onPress={() => router.push('/salomatlik/ruhiy')} style={[s.card, { borderColor: C.goldSoft }]} accessibilityRole="button">
        <View style={s.row}><Text style={s.h2}>Ruhiy</Text><Text style={s.dim}>shaxsiy · ochish ›</Text></View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {PRAYERS.map((x) => {
            const on = !!pd.prayers?.[x.id];
            return (
              <Pressable key={x.id} hitSlop={4} onPress={() => { Haptics.selectionAsync().catch(() => {}); psyDay(today, (d) => ({ ...d, prayers: { ...d.prayers, [x.id]: !on } })); }}
                style={{ alignItems: 'center', gap: 6, minWidth: 56 }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={x.title}>
                <View style={[s.dot, on && s.dotOn]}>{on ? <Text style={{ color: C.bg, fontWeight: '700' }}>✓</Text> : null}</View>
                <Text style={[s.dim, on && { color: C.text }]}>{x.title}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={s.dim}>Namoz {prayed}/5 · zikr {zikr} · qazo {qazo}{p?.pos ? ` · oyat ${p.pos}` : ''}</Text>
      </Pressable>

      <Pressable onPress={() => router.push('/salomatlik/jismoniy')} style={s.card} accessibilityRole="button">
        <View style={s.row}><Text style={s.h2}>Jismoniy</Text><Text style={s.dim}>ochish ›</Text></View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={s.stat}>
            <Text style={s.big}>{sl ? fmtMin(sleepMin(sl)) : '—'}</Text>
            <Text style={s.dim}>{sl ? `uyqu · ${sl.bed}–${sl.wake}${sl.q ? ` · ${'★'.repeat(sl.q)}` : ''}` : 'uyqu kiritilmagan'}</Text>
          </View>
          <View style={s.stat}>
            <Text style={s.big}>{exMin ? fmtMin(exMin) : exN ? `${exN} ta` : '—'}</Text>
            <Text style={s.dim}>bugungi mashq</Text>
          </View>
        </View>
      </Pressable>

      <Pressable onPress={() => router.push('/salomatlik/mental')} style={s.card} accessibilityRole="button">
        <View style={s.row}><Text style={s.h2}>Mental</Text><Text style={s.dim}>shaxsiy · ochish ›</Text></View>
        <Text style={s.dim}>{mood?.mood ? `Bugun: kayfiyat ${mood.mood} · energiya ${mood.energy ?? '—'} · stress ${mood.stress ?? '—'}` : 'Bugungi holat hali belgilanmagan'}</Text>
        <Pressable onPress={() => router.push('/salomatlik/mental')} style={{ alignSelf: 'flex-start' }}><Text style={{ color: C.gold }}>Nafas mashqi · fikrni tekshirish ›</Text></Pressable>
      </Pressable>
    </Screen>
  );
}

const s = StyleSheet.create({
  h1: { fontFamily: FONT_INSCR, fontSize: 34, color: C.gold, marginBottom: 4 },
  h2: { fontFamily: FONT_INSCR, fontSize: 22, color: C.text },
  dim: { color: C.dim, fontSize: 12, fontFamily: FONT_UI.r },
  big: { color: C.text, fontSize: 22, fontFamily: FONT_UI.b },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 16, padding: 16, gap: 12, marginTop: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  dot: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.6, borderColor: C.subtle2, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: C.gold, borderColor: C.gold },
  stat: { flex: 1, gap: 2, padding: 12, borderRadius: 12, backgroundColor: C.bg },
});
