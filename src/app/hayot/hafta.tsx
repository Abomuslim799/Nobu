/**
 * Hafta — sohalar bo'yicha vaqt (ustuvorlik tartibida), kunlar, 3 ta vazifa natijasi, chegaralar va sprint.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { dayKey } from '@/core/date';
import { C } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { AREAS, addDays, byArea, fmtMin, minutesOn, weekDays, weekOf, type Area } from '@/features/life/model';
import { Box, Btn, L, Top } from '@/features/life/parts';
import { life, useLife } from '@/features/life/store';
import { Dot } from '@/features/life/ui';
import { useProgress } from '@/store';

const WD = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

export default function Hafta() {
  const l = useLife();
  const { data } = useProgress();
  const [off, setOff] = useState(0);
  const [edit, setEdit] = useState(false);
  const today = dayKey();
  const mon = addDays(weekOf(today), off * 7);
  const days = weekDays(mon);

  const st = useMemo(() => {
    if (!l) return null;
    const per = days.map((d) => (d > today ? {} : minutesOn(l, d, data.days[d]?.read ?? 0)));
    const perArea = per.map((m) => byArea(l, m));
    const area = { sog: 0, osi: 0, oil: 0, ish: 0, bos: 0 } as Record<Area, number>;
    perArea.forEach((m) => (Object.keys(m) as Area[]).forEach((k) => { area[k] += m[k]; }));
    const acts: Record<string, number> = {};
    per.forEach((m) => Object.entries(m).forEach(([k, v]) => { acts[k] = (acts[k] ?? 0) + v; }));
    const [eh, em] = l.workEnd.split(':').map(Number);
    const late = l.logs.filter((g) => days.includes(g.day) && l.acts.find((a) => a.id === g.act)?.area === 'ish')
      .filter((g) => { const t = new Date(g.at); return t.getHours() * 60 + t.getMinutes() > eh * 60 + em; }).reduce((a, g) => a + g.min, 0);
    const tops = days.flatMap((d) => l.days[d]?.top ?? []);
    const first = l.logs.reduce((m, g) => (g.day < m ? g.day : m), today);   // ilova ishlatila boshlangan kundan oldingilar hisoblanmaydi
    const sogLow = days.filter((d, i) => d >= first && d < today && perArea[i].sog < l.minSog).length;
    const prevMon = addDays(mon, -7);
    const prevOila = weekDays(prevMon).reduce((a, d) => a + byArea(l, minutesOn(l, d)).oil, 0);
    return { perArea, area, acts, late, tops, sogLow, prevOila };
  }, [l, days, today, data.days, mon]);

  if (!l || !st) return <Screen><Top title="Hafta" /></Screen>;
  const max = Math.max(1, ...Object.values(st.area));
  const dayMax = Math.max(60, ...st.perArea.map((m) => Object.values(m).reduce((a, b) => a + b, 0)));
  const sprint = l.sprint && l.sprint.from <= today && today <= l.sprint.to;
  const oilLow = !sprint && st.area.oil < l.minOila && (off < 0 || new Date().getDay() === 0);
  const twoLow = oilLow && st.prevOila < l.minOila;
  const topDone = st.tops.filter((t) => t.done).length;
  const [d1, m1] = [Number(mon.slice(8)), Number(days[6].slice(8))];

  return (
    <Screen>
      <Top title="Hafta" sub={`${d1}–${m1} · ${off === 0 ? 'shu hafta' : `${-off} hafta oldin`}${sprint ? ' · SPRINT' : ''}`} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => setOff(off - 1)} style={[L.chip, { flex: 1, justifyContent: 'center' }]}><Text style={L.txt}>‹ Oldingi</Text></Pressable>
        <Pressable onPress={() => off < 0 && setOff(off + 1)} style={[L.chip, { flex: 1, justifyContent: 'center', opacity: off < 0 ? 1 : 0.4 }]}><Text style={L.txt}>Keyingi ›</Text></Pressable>
      </View>

      <Box title="Sohalar" right="ustuvorlik tartibida">
        {AREAS.map((a) => {
          const m = st.area[a.id];
          const warn = (a.id === 'oil' && oilLow) || (a.id === 'sog' && st.sogLow >= 2);
          return (
            <View key={a.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Dot area={a.id} /><Text style={[L.txt, { flex: 1 }]}>{a.title}</Text>
                <Text style={[L.txt, { fontWeight: '700', color: warn ? C.red : C.text }]}>{fmtMin(m)}</Text>
              </View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: C.subtle2 }}><View style={{ width: `${(m / max) * 100}%`, height: 6, borderRadius: 3, backgroundColor: a.color }} /></View>
              {a.id === 'sog' && <Text style={[L.dim, st.sogLow >= 2 && { color: C.red }]}>kuniga kamida {l.minSog} daq{st.sogLow ? ` · ${st.sogLow} kun kam` : ''}</Text>}
              {a.id === 'oil' && <Text style={[L.dim, oilLow && { color: C.red }]}>haftasiga kamida {fmtMin(l.minOila)}{twoLow ? ' · ⚠ 2-hafta ketma-ket past' : ''}</Text>}
              {a.id === 'ish' && st.late > 0 && <Text style={L.dim}>shundan {l.workEnd} dan keyin: {fmtMin(st.late)}</Text>}
            </View>
          );
        })}
      </Box>

      <Box title="Kunlar">
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 140 }}>
          {st.perArea.map((m, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <View style={{ width: 18, height: 118, justifyContent: 'flex-end', borderRadius: 4, overflow: 'hidden' }}>
                {AREAS.slice().reverse().map((a) => m[a.id] ? <View key={a.id} style={{ height: (m[a.id] / dayMax) * 118, backgroundColor: a.color, marginTop: 1 }} /> : null)}
              </View>
              <Text style={[L.dim, days[i] === today && { color: C.text, fontWeight: '700' }]}>{WD[i]}</Text>
            </View>
          ))}
        </View>
      </Box>

      <Box title="3 ta vazifa" right={st.tops.length ? `${topDone}/${st.tops.length} · ${Math.round((topDone / st.tops.length) * 100)}%` : "hali yo'q"}>
        {st.tops.filter((t) => !t.done).length > 0 && <Text style={L.dim}>Qolganlar: {[...new Set(st.tops.filter((t) => !t.done).map((t) => t.title))].join(', ')}</Text>}
      </Box>

      <Box title="Ishlar" right="ko'pidan ozigacha">
        {Object.entries(st.acts).sort((a, b) => b[1] - a[1]).map(([id, m]) => {
          const a = l.acts.find((x) => x.id === id);
          return a ? (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 }}>
              <Dot area={a.area} /><Text style={[L.txt, { flex: 1 }]}>{a.title}</Text><Text style={L.dim}>{fmtMin(m)}</Text>
            </View>
          ) : null;
        })}
        {!Object.keys(st.acts).length && <Text style={L.dim}>Bu hafta hali hech narsa yozilmagan</Text>}
      </Box>

      <Box title="Sprint hafta">
        <Text style={L.dim}>Ishga berilish kerak bo'lsa — oldindan e'lon qiling. Bu davrda ogohlantirish bo'lmaydi. Keyin 1 hafta tiklanish.</Text>
        {l.sprint && l.sprint.to >= today
          ? <Btn ghost label={`Sprint: ${l.sprint.from.slice(5)} → ${l.sprint.to.slice(5)} · bekor qilish`} onPress={() => life.setSprint(undefined)} />
          : <Btn ghost label="Shu haftani sprint deb e'lon qilish" onPress={() => life.setSprint({ from: weekOf(today), to: addDays(weekOf(today), 6) })} />}
      </Box>

      <Box title="Chegaralar" right={edit ? '' : "o'zgartirish ›"}>
        {edit ? (
          <View style={{ gap: 8 }}>
            <Limit label="Oila, haftasiga (soat)" value={String(l.minOila / 60)} onSave={(v) => life.setLimits({ minOila: Math.round(v * 60) })} />
            <Limit label="Sog'liq, kuniga (daqiqa)" value={String(l.minSog)} onSave={(v) => life.setLimits({ minSog: Math.round(v) })} />
            <Btn ghost label="Tayyor" onPress={() => setEdit(false)} />
          </View>
        ) : <Pressable onPress={() => setEdit(true)}><Text style={L.dim}>Oila ≥ {fmtMin(l.minOila)}/hafta · Sog'liq ≥ {l.minSog} daq/kun · ish {l.workEnd} gacha</Text></Pressable>}
      </Box>

      <Btn label="Yakshanba baholashi ›" onPress={() => router.push({ pathname: '/hayot/baholash', params: { week: mon } })} />
    </Screen>
  );
}

function Limit({ label, value, onSave }: { label: string; value: string; onSave: (v: number) => void }) {
  const [v, setV] = useState(value);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text style={[L.txt, { flex: 1 }]}>{label}</Text>
      <TextInput value={v} onChangeText={setV} onEndEditing={() => { const n = parseFloat(v.replace(',', '.')); if (n >= 0) onSave(n); }} keyboardType="decimal-pad"
        style={[L.input, { width: 80, textAlign: 'center' }]} />
    </View>
  );
}
