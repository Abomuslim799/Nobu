/**
 * Ishlar — barcha odat va ishlar ro'yxati (soha bo'yicha, ustuvorlik tartibida): qo'shish, tahrir, yashirish.
 */
import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { dayKey } from '@/core/date';
import { C } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { AREAS, fmtMin, minutesOn, type Act, type Area } from '@/features/life/model';
import { Box, L, Top } from '@/features/life/parts';
import { life, useLife } from '@/features/life/store';
import { ActSheet, Dot } from '@/features/life/ui';
import { useProgress } from '@/store';

export default function Ishlar() {
  const l = useLife();
  const { todayRead } = useProgress();
  const [name, setName] = useState('');
  const [area, setArea] = useState<Area>('osi');
  const [sheet, setSheet] = useState<string | null>(null);
  const mins = useMemo(() => (l ? minutesOn(l, dayKey(), todayRead) : {}), [l, todayRead]);
  if (!l) return <Screen><Top title="Ishlar" /></Screen>;
  const row = (a: Act) => (
    <Pressable key={a.id} onPress={() => setSheet(a.id)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderColor: C.cardBorder }}>
      <Text style={[L.txt, { flex: 1 }, a.hidden && { color: C.dim, textDecorationLine: 'line-through' }]}>{a.title}{a.auto === 'read' ? <Text style={L.dim}>  · taymer</Text> : null}</Text>
      <Text style={L.dim}>{mins[a.id] ? `bugun ${fmtMin(mins[a.id])}` : `odatda ${a.usual} daq`}</Text>
    </Pressable>
  );
  const hidden = l.acts.filter((a) => a.hidden);
  return (
    <Screen>
      <Top title="Ishlar" sub="Bossangiz — vaqt, soha, nom, yashirish" />
      <Box title="Yangi ish">
        <TextInput value={name} onChangeText={setName} placeholder="Nomi (masalan: Suzish)" placeholderTextColor={C.dim} style={L.input} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {AREAS.map((a) => (
            <Pressable key={a.id} onPress={() => setArea(a.id)} style={[L.chip, area === a.id && { borderColor: a.color }]}>
              <Dot area={a.id} size={8} /><Text style={[L.txt, area !== a.id && { color: C.dim }]}>{a.title}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => { if (name.trim()) { life.addAct(name, area); setName(''); } }} style={[L.chip, { justifyContent: 'center', borderColor: C.gold, opacity: name.trim() ? 1 : 0.4 }]}>
          <Text style={{ color: C.gold, fontWeight: '700' }}>+ Qo'shish</Text>
        </Pressable>
      </Box>
      {AREAS.map((a) => {
        const xs = l.acts.filter((x) => x.area === a.id && !x.hidden);
        return xs.length ? (
          <Box key={a.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Dot area={a.id} /><Text style={{ color: a.color, fontWeight: '700', letterSpacing: 1.2 }}>{a.title.toUpperCase()}</Text></View>
            {xs.map(row)}
          </Box>
        ) : null;
      })}
      {hidden.length > 0 && <Box title="Tashlanganlar">{hidden.map(row)}</Box>}
      <ActSheet act={sheet ? l.acts.find((a) => a.id === sheet) ?? null : null} today={sheet ? mins[sheet] ?? 0 : 0} onClose={() => setSheet(null)} />
    </Screen>
  );
}
