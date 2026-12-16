/**
 * Jismoniy — uyqu (yotish, turish, sifat) va mashqlar (tur → daqiqa / km / set×takror).
 *   Mashq daqiqalari Bugun'dagi "Sport" ishiga ham yoziladi (Sog'liq). Eski kundalik sporti bir marta ko'chiriladi.
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { dayKey } from '@/core/date';
import { KEYS, readJSON } from '@/core/storage';
import { C } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { shiftTime, sleepMin, type Exercise, type Sleep } from '@/features/health/model';
import { body } from '@/features/health/store';
import { addDays, fmtMin, uid } from '@/features/life/model';
import { Box, Btn, L, Top } from '@/features/life/parts';
import { life } from '@/features/life/store';

const WD = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
interface OldSport { day: string; type: string; distance?: number | null; minutes?: number | null }

export default function Jismoniy() {
  const b = body.useStore();
  const today = dayKey();
  const last = useMemo(() => (b ? Object.keys(b.sleep).sort().pop() : undefined), [b]);
  const [sl, setSl] = useState<Sleep | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [min, setMin] = useState(''); const [km, setKm] = useState(''); const [sets, setSets] = useState(''); const [reps, setReps] = useState('');
  const [newType, setNewType] = useState('');

  useEffect(() => {
    if (b && !sl) setSl(b.sleep[today] ?? { ...(last ? b.sleep[last] : { bed: '23:00', wake: '06:30' }), q: undefined });
  }, [b, sl, today, last]);

  // Eski kundalik sporti — bir marta
  useEffect(() => {
    if (!b || b.imported) return;
    readJSON<{ sport?: OldSport[] } | null>(KEYS.kundalik, null).then((k) => {
      const old: Exercise[] = (k?.sport ?? []).map((x) => ({ id: uid(), day: x.day, type: x.type || 'Sport', min: x.minutes ?? undefined, km: x.distance ?? undefined, at: 0 }));
      body.set((v) => ({ ...v, imported: true, ex: [...old, ...v.ex], types: [...new Set([...v.types, ...old.map((o) => o.type)])] }));
    });
  }, [b]);

  if (!b || !sl) return <Screen><Top title="Jismoniy" /></Screen>;
  const saved = b.sleep[today];
  const saveSleep = (x: Sleep) => { setSl(x); body.set((v) => ({ ...v, sleep: { ...v.sleep, [today]: x } })); };
  const step = (k: 'bed' | 'wake', by: number) => { const x = { ...sl, [k]: shiftTime(sl[k], by) }; if (saved) saveSleep(x); else setSl(x); };
  const days7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const todayEx = b.ex.filter((e) => e.day === today);

  const addEx = () => {
    if (!type) return;
    const e: Exercise = { id: uid(), day: today, type, at: Date.now(), min: parseInt(min, 10) || undefined, km: parseFloat(km.replace(',', '.')) || undefined, sets: parseInt(sets, 10) || undefined, reps: parseInt(reps, 10) || undefined };
    if (!e.min && !e.km && !e.sets) return;
    body.set((v) => ({ ...v, ex: [...v.ex, e] }));
    if (e.min) life.log(life.ensureAct('Sport', 'sog'), e.min);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setMin(''); setKm(''); setSets(''); setReps('');
  };
  const desc = (e: Exercise) => [e.min && fmtMin(e.min), e.km && `${e.km} km`, e.sets && `${e.sets}×${e.reps ?? '?'}`].filter(Boolean).join(' · ');

  return (
    <Screen>
      <Top title="Jismoniy" sub="Uyqu va mashqlar" />

      <Box title="Uyqu" right={saved ? `saqlandi · ${fmtMin(sleepMin(saved))}` : 'kechagi kecha'}>
        {(['bed', 'wake'] as const).map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[L.txt, { flex: 1 }]}>{k === 'bed' ? 'Yotdim' : 'Turdim'}</Text>
            <Pressable onPress={() => step(k, -15)} style={[L.chip, { width: 52, justifyContent: 'center' }]} accessibilityLabel="15 daqiqa oldin"><Text style={L.txt}>−15</Text></Pressable>
            <Text style={{ color: C.text, fontSize: 22, fontWeight: '700', width: 72, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{sl[k]}</Text>
            <Pressable onPress={() => step(k, 15)} style={[L.chip, { width: 52, justifyContent: 'center' }]} accessibilityLabel="15 daqiqa keyin"><Text style={L.txt}>+15</Text></Pressable>
          </View>
        ))}
        <Text style={L.dim}>Davomiyligi: {fmtMin(sleepMin(sl))}. Turgandan keyingi holat:</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[1, 2, 3, 4, 5].map((q) => (
            <Pressable key={q} onPress={() => saveSleep({ ...sl, q })} style={[L.seg, sl.q === q && L.segOn]} accessibilityLabel={`Sifat ${q}`}>
              <Text style={[L.segT, sl.q === q && { color: C.text, fontWeight: '700' }]}>{q}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={L.dim}>1 — juda yomon · 3 — o'rtacha · 5 — tetik. Bahoni bossangiz — saqlanadi.</Text>
        {!saved && <Btn ghost label="Bahosiz saqlash" onPress={() => saveSleep(sl)} />}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 96, gap: 6, marginTop: 4 }}>
          {days7.map((d) => {
            const m = sleepMin(b.sleep[d]);
            const [y, mo, dd] = d.split('-').map(Number);
            return (
              <View key={d} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <Text style={[L.dim, { fontSize: 10 }]}>{m ? (m / 60).toFixed(1) : ''}</Text>
                <View style={{ width: 16, height: Math.max(2, (m / 600) * 64), borderRadius: 4, backgroundColor: m >= 420 ? '#6FBF8E' : m ? C.gold : C.subtle2 }} />
                <Text style={[L.dim, d === today && { color: C.text }]}>{WD[new Date(y, mo - 1, dd).getDay()]}</Text>
              </View>
            );
          })}
        </View>
      </Box>

      <Box title="Mashq" right={todayEx.length ? `bugun ${todayEx.length} ta` : ''}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {b.types.map((t) => (
            <Pressable key={t} onPress={() => setType(t)} onLongPress={() => body.set((v) => ({ ...v, types: v.types.filter((x) => x !== t) }))}
              style={[L.chip, type === t && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
              <Text style={L.txt}>{t}</Text>
            </Pressable>
          ))}
          <TextInput value={newType} onChangeText={setNewType} placeholder="+ tur" placeholderTextColor={C.dim} returnKeyType="done"
            onSubmitEditing={() => { const t = newType.trim(); if (t) { body.set((v) => ({ ...v, types: [...new Set([...v.types, t])] })); setType(t); setNewType(''); } }}
            style={[L.chip, { color: C.text, minWidth: 80 }]} />
        </View>
        {type && (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field label="daqiqa" v={min} set={setMin} /><Field label="km" v={km} set={setKm} decimal />
              <Field label="set" v={sets} set={setSets} /><Field label="takror" v={reps} set={setReps} />
            </View>
            <Btn label={`${type} — saqlash`} onPress={addEx} />
          </>
        )}
        {todayEx.map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 }}>
            <Text style={[L.txt, { flex: 1 }]}>{e.type}</Text><Text style={L.dim}>{desc(e)}</Text>
            <Pressable onPress={() => body.set((v) => ({ ...v, ex: v.ex.filter((x) => x.id !== e.id) }))} hitSlop={10}><Text style={{ color: C.dim, fontSize: 18 }}>×</Text></Pressable>
          </View>
        ))}
        <Text style={L.dim}>Daqiqa yozilsa — Bugun'dagi Sport'ga ham qo'shiladi. Turni ushlab tursangiz — o'chadi.</Text>
      </Box>

      <Box title="Oxirgi 14 kun">
        {Array.from({ length: 14 }, (_, i) => addDays(today, -i)).map((d) => {
          const xs = b.ex.filter((e) => e.day === d);
          return xs.length ? (
            <View key={d} style={{ flexDirection: 'row', gap: 10, minHeight: 30, alignItems: 'center' }}>
              <Text style={[L.dim, { width: 44 }]}>{d.slice(8)}.{d.slice(5, 7)}</Text>
              <Text style={[L.txt, { flex: 1 }]} numberOfLines={2}>{xs.map((e) => `${e.type}${desc(e) ? ` (${desc(e)})` : ''}`).join(', ')}</Text>
            </View>
          ) : null;
        })}
      </Box>
    </Screen>
  );
}

function Field({ label, v, set, decimal }: { label: string; v: string; set: (s: string) => void; decimal?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <TextInput value={v} onChangeText={set} keyboardType={decimal ? 'decimal-pad' : 'number-pad'} style={[L.input, { textAlign: 'center', paddingHorizontal: 4 }]} />
      <Text style={[L.dim, { textAlign: 'center' }]}>{label}</Text>
    </View>
  );
}
