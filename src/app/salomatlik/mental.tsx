/**
 * Mental — kunlik holat, bog'liqliklar (uyqu, sport, ish, oila ↔ kayfiyat), nafas mashqi, fikrni tekshirish, shukrlar.
 *   Shaxsiy: faqat shu yerda ko'rinadi. Ilova davolamaydi — uzoq past kayfiyatda mutaxassisni tavsiya qiladi.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { dayKey } from '@/core/date';
import { C } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { Breath } from '@/features/health/breath';
import { link, lowStreak, mental, setMood } from '@/features/health/mental';
import { sleepMin } from '@/features/health/model';
import { body } from '@/features/health/store';
import { addDays, byArea, minutesOn, uid } from '@/features/life/model';
import { Box, Btn, L, Top } from '@/features/life/parts';
import { useLife } from '@/features/life/store';

const COL = { mood: '#E3B860', energy: '#7DB8C9', stress: '#E0705F' } as const;

export default function Mental() {
  const m = mental.useStore(), b = body.useStore(), l = useLife();
  const today = dayKey();
  const [breath, setBreath] = useState(false);
  const [th, setTh] = useState<{ what: string; thought: string; other: string } | null>(null);

  const links = useMemo(() => {
    if (!m || !b || !l) return [];
    const area = (d: string) => byArea(l, minutesOn(l, d));
    return [
      link(m.days, 'Uyqu 7+ soat', (d) => (b.sleep[d] ? sleepMin(b.sleep[d]) >= 420 : null)),
      link(m.days, 'Sport qilingan kun', (d) => b.ex.some((e) => e.day === d)),
      link(m.days, 'Ish 9+ soat', (d) => area(d).ish >= 540),
      link(m.days, 'Oila bilan vaqt bor', (d) => area(d).oil > 0),
    ].filter(Boolean) as NonNullable<ReturnType<typeof link>>[];
  }, [m, b, l]);

  if (!m) return <Screen><Top title="Mental" /></Screen>;
  const t = m.days[today] ?? {};
  const days14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const filled = Object.values(m.days).filter((x) => x.mood).length;

  return (
    <Screen>
      <Top title="Mental" sub="Shaxsiy — faqat shu yerda ko'rinadi" />

      {lowStreak(m.days, today) && (
        <View style={{ marginTop: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.red, gap: 4 }}>
          <Text style={{ color: C.text, fontWeight: '700' }}>Oxirgi 2 haftada kayfiyat ko'p kun past</Text>
          <Text style={L.dim}>Bu holat uzoq davom etsa, psixolog yoki shifokor bilan gaplashish foydali. Ilova faqat kuzatadi — davolamaydi. Ishonchli odamingizga aytib qo'yish ham yordam beradi.</Text>
        </View>
      )}

      <Box title="Bugun" right="kechki tahlilda ham so'raladi">
        {([['mood', 'Kayfiyat'], ['energy', 'Energiya'], ['stress', 'Stress']] as const).map(([k, tt]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[L.txt, { width: 82 }]}>{tt}</Text>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setMood(today, { [k]: n })} style={[L.seg, { minHeight: 40 }, t[k] === n && L.segOn]} accessibilityLabel={`${tt} ${n}`}>
                <Text style={[L.segT, t[k] === n && { color: C.text, fontWeight: '700' }]}>{n}</Text>
              </Pressable>
            ))}
          </View>
        ))}
      </Box>

      <Box title="14 kun">
        {(['mood', 'energy', 'stress'] as const).map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 44 }}>
            <Text style={[L.dim, { width: 62 }]}>{k === 'mood' ? 'kayfiyat' : k === 'energy' ? 'energiya' : 'stress'}</Text>
            {days14.map((d) => {
              const v = m.days[d]?.[k];
              return <View key={d} style={{ flex: 1, height: v ? v * 8 : 2, borderRadius: 3, backgroundColor: v ? COL[k] : C.subtle2, opacity: d === today ? 1 : 0.8 }} />;
            })}
          </View>
        ))}
      </Box>

      <Box title="Nima ta'sir qiladi?" right={`${filled} kun yozilgan`}>
        {links.length === 0 && <Text style={L.dim}>Kamida 2–3 hafta holat yozilgach chiqadi: uyqu, sport, ish soati va oila vaqti kayfiyatga qanday ta'sir qilayotgani.</Text>}
        {links.map((x) => {
          const d = x.yes - x.no;
          return (
            <View key={x.label} style={{ gap: 2 }}>
              <Text style={L.txt}>{x.label}: <Text style={{ color: d > 0.3 ? '#6FBF8E' : d < -0.3 ? C.red : C.dim, fontWeight: '700' }}>{d >= 0 ? '+' : ''}{d.toFixed(1)}</Text></Text>
              <Text style={L.dim}>kayfiyat {x.yes.toFixed(1)} ({x.nYes} kun) · boshqa kunlar {x.no.toFixed(1)} ({x.nNo} kun)</Text>
            </View>
          );
        })}
        {links.length > 0 && <Text style={L.dim}>Bu bog'liqlik, sabab emas — lekin qayerga e'tibor berishni ko'rsatadi.</Text>}
      </Box>

      <Box title="Tez yordam">
        <Btn label="Nafas mashqi · 1–5 daqiqa" onPress={() => setBreath(true)} />
        <Btn ghost label="Fikrni tekshirish · 2 daqiqa" onPress={() => setTh({ what: '', thought: '', other: '' })} />
        {th && (
          <View style={{ gap: 8, marginTop: 6 }}>
            <TextInput value={th.what} onChangeText={(v) => setTh({ ...th, what: v })} placeholder="Nima bo'ldi?" placeholderTextColor={C.dim} style={L.input} multiline />
            <TextInput value={th.thought} onChangeText={(v) => setTh({ ...th, thought: v })} placeholder="Boshimda qanday fikr aylanyapti?" placeholderTextColor={C.dim} style={L.input} multiline />
            <TextInput value={th.other} onChangeText={(v) => setTh({ ...th, other: v })} placeholder="Bunga boshqacha qarash bormi? Do'stimga nima der edim?" placeholderTextColor={C.dim} style={L.input} multiline />
            <Btn label="Saqlash" disabled={!th.what.trim() && !th.thought.trim()} onPress={() => { mental.set((x) => ({ ...x, thoughts: [{ id: uid(), at: Date.now(), ...th }, ...x.thoughts] })); setTh(null); }} />
          </View>
        )}
        <Text style={L.dim}>Nafas: bugun {Math.round((m.breaths[today] ?? 0) / 60)} daqiqa</Text>
      </Box>

      {m.thoughts.length > 0 && (
        <Box title="Fikr yozuvlari" right={`${m.thoughts.length} ta`}>
          {m.thoughts.slice(0, 10).map((x) => (
            <View key={x.id} style={{ gap: 2, borderTopWidth: 1, borderColor: C.cardBorder, paddingTop: 8 }}>
              <Text style={L.dim}>{new Date(x.at).toLocaleDateString()}</Text>
              {x.what ? <Text style={L.txt}>{x.what}</Text> : null}
              {x.thought ? <Text style={[L.txt, { color: C.dim }]}>💭 {x.thought}</Text> : null}
              {x.other ? <Text style={[L.txt, { color: '#6FBF8E' }]}>↻ {x.other}</Text> : null}
            </View>
          ))}
        </Box>
      )}

      <Box title="Shukrlar">
        {Object.entries(m.days).filter(([, v]) => v.shukr).sort((a, b2) => b2[0].localeCompare(a[0])).slice(0, 14).map(([d, v]) => (
          <View key={d} style={{ flexDirection: 'row', gap: 10 }}><Text style={[L.dim, { width: 44 }]}>{d.slice(8)}.{d.slice(5, 7)}</Text><Text style={[L.txt, { flex: 1 }]}>{v.shukr}</Text></View>
        ))}
        <Text style={{ color: C.gold, paddingVertical: 6 }} onPress={() => router.push('/hayot/kechki')}>Kechki tahlilda yoziladi ›</Text>
      </Box>

      <Breath open={breath} onClose={() => setBreath(false)} onDone={(sec) => { mental.set((x) => ({ ...x, breaths: { ...x.breaths, [today]: (x.breaths[today] ?? 0) + sec } })); setBreath(false); }} />
    </Screen>
  );
}
