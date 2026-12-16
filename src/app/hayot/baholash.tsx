/**
 * Yakshanba baholashi — haftada vaqt ketgan har bir ishga 2 savol: Muhimmidi? Foyda berdimi?
 *   O'tgan haftaning javobi oldindan tanlangan turadi (o'zgarmagan bo'lsa — faqat "Keyingisi").
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { dayKey } from '@/core/date';
import { C } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { VERDICTS, addDays, areaOf, fmtMin, minutesOn, verdict, weekDays, weekOf, type Verdict } from '@/features/life/model';
import { Box, Btn, L, Seg, Top } from '@/features/life/parts';
import { life, useLife } from '@/features/life/store';
import { Dot } from '@/features/life/ui';
import { useProgress } from '@/store';

const ACTION: Record<Verdict, string> = {
  kop: "Keyingi hafta ko'proq vaqt bering", usul: "Tashlamang — usulini o'zgartiring yoki natijani kuting",
  chegara: 'Qoladi, lekin chegarasi bilan', tashla: "Tashlang — ro'yxatdan yashiriladi",
};

export default function Baholash() {
  const l = useLife();
  const { data } = useProgress();
  const p = useLocalSearchParams<{ week?: string }>();
  const week = p.week ?? weekOf(dayKey());
  const prev = addDays(week, -7);
  const [i, setI] = useState(0);

  const list = useMemo(() => {
    if (!l) return [];
    const tot: Record<string, number> = {}, last: Record<string, number> = {};
    weekDays(week).forEach((d) => Object.entries(minutesOn(l, d, data.days[d]?.read ?? 0)).forEach(([k, v]) => { tot[k] = (tot[k] ?? 0) + v; }));
    weekDays(prev).forEach((d) => Object.entries(minutesOn(l, d, data.days[d]?.read ?? 0)).forEach(([k, v]) => { last[k] = (last[k] ?? 0) + v; }));
    return Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([id, m]) => ({ act: l.acts.find((a) => a.id === id)!, m, last: last[id] ?? 0 })).filter((x) => x.act);
  }, [l, week, prev, data.days]);

  if (!l) return <Screen><Top title="Baholash" /></Screen>;
  const ev = l.evals[week] ?? {};
  const done = i >= list.length;
  const cur = done ? null : list[i];
  const e = cur ? ev[cur.act.id] ?? l.evals[prev]?.[cur.act.id] : undefined;
  const set = (k: 'imp' | 'use', v: boolean) => cur && life.setEval(week, cur.act.id, { imp: e?.imp ?? false, use: e?.use ?? false, [k]: v });
  const v = verdict(e);
  const groups = (Object.keys(VERDICTS) as Verdict[]).map((k) => ({ k, items: list.filter((x) => verdict(ev[x.act.id]) === k) }));

  return (
    <Screen>
      <Top title="Baholash" sub={`${week.slice(8)}.${week.slice(5, 7)} haftasi · ${Math.min(i + 1, list.length)}/${list.length}`} />
      {!list.length && <Box><Text style={L.dim}>Bu hafta vaqt yozilmagan — baholash uchun ish yo'q.</Text></Box>}

      {cur && (
        <Box>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Dot area={cur.act.area} /><Text style={L.dim}>{areaOf(cur.act.area).title}</Text></View>
          <Text style={L.h1}>{cur.act.title}</Text>
          <Text style={L.dim}>bu hafta <Text style={{ color: C.text, fontWeight: '700' }}>{fmtMin(cur.m)}</Text> · o'tgan hafta {fmtMin(cur.last)}
            {cur.last ? <Text style={{ color: cur.m > cur.last ? C.gold : C.dim }}>  {cur.m >= cur.last ? '+' : ''}{Math.round(((cur.m - cur.last) / cur.last) * 100)}%</Text> : null}</Text>
          <Text style={[L.txt, { marginTop: 6 }]}>Muhimmidi?</Text>
          <Seg items={[['ha', 'Ha'], ['yoq', "Yo'q"]]} value={e ? (e.imp ? 'ha' : 'yoq') : undefined} onChange={(x) => set('imp', x === 'ha')} />
          <Text style={L.txt}>Foyda berdimi? Maqsad vositani oqladimi?</Text>
          <Seg items={[['ha', 'Ha'], ['yoq', "Yo'q"]]} value={e ? (e.use ? 'ha' : 'yoq') : undefined} onChange={(x) => set('use', x === 'ha')} />
          {v && (
            <View style={{ padding: 12, borderRadius: 12, borderWidth: 1, borderColor: VERDICTS[v].color, gap: 2 }}>
              <Text style={{ color: VERDICTS[v].color, fontSize: 16, fontWeight: '700' }}>{VERDICTS[v].title}</Text>
              <Text style={L.dim}>{ACTION[v]}</Text>
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {i > 0 && <View style={{ flex: 1 }}><Btn ghost label="‹ Oldingi" onPress={() => setI(i - 1)} /></View>}
            <View style={{ flex: 2 }}><Btn label={i + 1 < list.length ? `Keyingisi — ${list[i + 1].act.title} ›` : 'Yakunlash ›'} disabled={!e}
              onPress={() => { if (!ev[cur.act.id] && e) life.setEval(week, cur.act.id, e); setI(i + 1); }} /></View>
          </View>
        </Box>
      )}

      {done && list.length > 0 && (
        <>
          <Box title="Natija">
            {groups.map(({ k, items }) => items.length ? (
              <View key={k} style={{ gap: 4 }}>
                <Text style={{ color: VERDICTS[k].color, fontWeight: '700' }}>{VERDICTS[k].title} <Text style={L.dim}>· {VERDICTS[k].sub}</Text></Text>
                <Text style={L.txt}>{items.map((x) => `${x.act.title} (${fmtMin(x.m)})`).join(', ')}</Text>
                {k === 'tashla' && items.some((x) => !x.act.hidden) && (
                  <Pressable onPress={() => items.forEach((x) => life.saveAct({ ...x.act, hidden: true }))}><Text style={{ color: C.gold, paddingVertical: 6 }}>Bularni ro'yxatdan yashirish</Text></Pressable>
                )}
              </View>
            ) : null)}
          </Box>
          <Box title="Muvozanat">
            <Text style={L.txt}>Shaxsiy hayotga bu hafta yetarli vaqt berdimmi?</Text>
            <Seg items={[['ha', 'Ha'], ['qisman', 'Qisman'], ['yoq', "Yo'q"]]} value={l.balance[week]} onChange={(x) => life.setBalance(week, x)} />
          </Box>
          <Btn label="Tayyor" onPress={() => router.back()} />
        </>
      )}
    </Screen>
  );
}
