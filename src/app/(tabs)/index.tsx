/**
 * Bugun — hayot nazorati: 3 ta vazifa (x/3), tez belgilash (bitta bosish = odatdagi vaqt), bugungi vaqt sohalar bo'yicha.
 *   Eski bosh sahifa (reyting, FR, streak, haftalik faollik) arxivda: src/features/old-home.tsx.txt.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { dayKey } from '@/core/date';
import { pushPlan } from '@/core/server';
import { firstFrame } from '@/core/perf';
import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { AREAS, addDays, byArea, fmtMin, minutesOn, type Act } from '@/features/life/model';
import { life, scheduleEvening, useLife } from '@/features/life/store';
import { ActSheet, AreaBar, Dot } from '@/features/life/ui';
import { todaySummary } from '@/features/todo/store';
import { DayMarks } from '@/features/health/day-marks';
import { useProgress } from '@/store';

const DAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];

export default function Bugun() {
  const l = useLife();
  const { data } = useProgress();
  const real = dayKey();
  // Kun: bugun yoki o'tgan 7 kundan biri (unutilgan kunni belgilash uchun)
  const [back, setBack] = useState(0);
  const today = addDays(real, -back), isToday = back === 0;
  const [y, mo, dd] = today.split('-').map(Number);
  const now = new Date(y, mo - 1, dd);
  const todayRead = data.days[today]?.read ?? 0;
  const [sheet, setSheet] = useState<Act | null>(null);
  const [toast, setToast] = useState<{ text: string; id: string } | null>(null);
  const tRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [todo, setTodo] = useState<{ done: number; total: number } | null>(null);
  useEffect(() => { firstFrame(); scheduleEvening(); todaySummary().then(setTodo); }, []);

  const top = l?.days[today]?.top ?? [];
  const done = top.filter((t) => t.done).length;
  const mins: Record<string, number> = l ? minutesOn(l, today, todayRead) : {};
  const areaMins = l ? byArea(l, mins) : null;
  const total = Object.values(mins).reduce((a, b) => a + b, 0);

  // 14 kunlik ishlatilish bo'yicha tartib — ko'p ishlatiladigani oldinda
  const acts = useMemo(() => {
    if (!l) return [];
    const from = Date.now() - 14 * 864e5, use: Record<string, number> = {};
    for (const g of l.logs) if (g.at > from) use[g.act] = (use[g.act] ?? 0) + 1;
    return l.acts.filter((a) => !a.hidden).sort((a, b) => (use[b.id] ?? 0) - (use[a.id] ?? 0) || AREAS.findIndex((x) => x.id === a.area) - AREAS.findIndex((x) => x.id === b.area));
  }, [l]);

  const leftKey = top.filter((t) => !t.done).map((t) => t.title).join('|');
  useEffect(() => { if (isToday && top.length) pushPlan({ done, total: top.length, left: leftKey ? leftKey.split('|') : [] }); }, [done, top.length, leftKey, isToday]);

  const quick = (a: Act) => {
    const id = life.log(a.id, a.usual, today);
    setToast({ text: `${a.title} +${fmtMin(a.usual)}`, id });
    if (tRef.current) clearTimeout(tRef.current);
    tRef.current = setTimeout(() => setToast(null), 4000);
  };
  const timerAct = isToday && l?.timer ? l.acts.find((a) => a.id === l.timer!.act) : undefined;

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <View style={s.head}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h1}>{isToday ? 'Bugun' : back === 1 ? 'Kecha' : `${back} kun oldin`}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Pressable onPress={() => setBack(Math.min(7, back + 1))} disabled={back >= 7} hitSlop={10} style={[s.dayBtn, back >= 7 && { opacity: 0.3 }]} accessibilityLabel="Oldingi kun"><Text style={s.dayBtnT}>‹</Text></Pressable>
              <Text style={s.sub}>{DAYS[now.getDay()]}, {now.getDate()}-{MONTHS[now.getMonth()]} · {fmtMin(total)}</Text>
              {!isToday && <Pressable onPress={() => setBack(back - 1)} hitSlop={10} style={s.dayBtn} accessibilityLabel="Keyingi kun"><Text style={s.dayBtnT}>›</Text></Pressable>}
            </View>
          </View>
          <Ring done={done} all={top.length} />
        </View>

        {!isToday && (
          <Pressable onPress={() => setBack(0)} style={s.past} accessibilityRole="button">
            <Text style={{ flex: 1, color: C.gold, fontSize: 13, fontFamily: FONT_UI.sb }}>O'tgan kun — belgilaganlaringiz {now.getDate()}-{MONTHS[now.getMonth()]} ga yoziladi</Text>
            <Text style={{ color: C.gold, fontSize: 13, fontFamily: FONT_UI.b }}>Bugunga ›</Text>
          </Pressable>
        )}

        {/* 3 ta vazifa */}
        <View style={s.card}>
          <View style={s.cardHead}><Text style={s.h2}>{isToday ? 'Bugungi 3 ta' : '3 ta vazifa'}</Text><Text style={s.dim}>1% bo'lsa ham — bajarildi</Text></View>
          {top.length === 0 ? (
            <Pressable onPress={() => router.push({ pathname: '/hayot/kechki', params: { day: today } })} style={s.empty} accessibilityRole="button">
              <Text style={s.emptyT}>{isToday ? '+ Bugungi 3 ta ishni tanlash' : '+ Shu kunning 3 ta ishini kiritish'}</Text>
            </Pressable>
          ) : top.map((t, i) => {
            const a = t.act ? l?.acts.find((x) => x.id === t.act) : undefined;
            return (
              <Pressable key={t.id} onPress={() => life.toggleTop(today, t.id)} style={s.topRow} accessibilityRole="checkbox" accessibilityState={{ checked: t.done }}>
                <Text style={s.num}>{i + 1}</Text>
                {a ? <Dot area={a.area} /> : null}
                <Text style={[s.topT, t.done && s.strike]} numberOfLines={2}>{t.title}</Text>
                <View style={[s.box, t.done && s.boxOn]}>{t.done ? <Text style={s.tick}>✓</Text> : null}</View>
              </Pressable>
            );
          })}
        </View>

        <DayMarks day={today} />

        {timerAct && l?.timer ? (
          <View style={s.timer}>
            <View style={s.pulse} />
            <Text style={{ flex: 1, color: C.text, fontSize: 15, fontFamily: FONT_UI.r }}>{timerAct.title} <Elapsed start={l.timer.start} /></Text>
            <Pressable onPress={() => life.cancelTimer()} hitSlop={8} style={{ paddingHorizontal: 8 }}><Text style={s.dim}>Bekor</Text></Pressable>
            <Pressable onPress={() => life.stopTimer()} style={s.stop} accessibilityRole="button"><Text style={s.stopT}>To'xtatish</Text></Pressable>
          </View>
        ) : null}

        {/* Tez belgilash */}
        <View style={s.card}>
          <View style={s.cardHead}><Text style={s.h2}>Nima qildingiz?</Text><Text style={s.dim}>bosish — odatdagi vaqt · ushlab turish — batafsil</Text></View>
          <View style={s.chips}>
            {acts.map((a) => (
              <Pressable key={a.id} onPress={() => quick(a)} onLongPress={() => setSheet(a)} delayLongPress={350}
                style={({ pressed }) => [s.chip, mins[a.id] ? { borderColor: AREAS.find((x) => x.id === a.area)!.color } : null, pressed && { opacity: 0.6 }]}
                accessibilityRole="button" accessibilityLabel={`${a.title}, ${a.usual} daqiqa qo'shish`} accessibilityHint="Ushlab tursangiz — batafsil">
                <Dot area={a.area} size={8} />
                <Text style={s.chipT}>{a.title}</Text>
                <Text style={s.chipM}>{mins[a.id] ? fmtMin(mins[a.id]) : `+${a.usual}`}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => router.push('/hayot/ishlar')} style={[s.chip, { borderStyle: 'dashed' }]} accessibilityRole="button">
              <Text style={[s.chipT, { color: C.gold }]}>+ Yangi / tahrir</Text>
            </Pressable>
          </View>
        </View>

        {/* Bugungi vaqt */}
        {total > 0 && areaMins && l ? (
          <View style={s.card}>
            <View style={s.cardHead}><Text style={s.h2}>Bugun</Text><Text style={s.dim}>{fmtMin(total)}</Text></View>
            <AreaBar mins={areaMins} />
            {Object.entries(mins).sort((a, b) => b[1] - a[1]).map(([id, m]) => {
              const a = l.acts.find((x) => x.id === id);
              if (!a) return null;
              return (
                <Pressable key={id} onPress={() => setSheet(a)} style={s.logRow}>
                  <Dot area={a.area} />
                  <Text style={{ flex: 1, color: C.text, fontSize: 15, fontFamily: FONT_UI.r }}>{a.title}{a.auto === 'read' && todayRead ? <Text style={s.dim}>  · taymer</Text> : null}</Text>
                  <Text style={s.dim}>{fmtMin(m)}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <Pressable onPress={() => router.push('/hayot/kechki')} style={s.link} accessibilityRole="button">
          <View style={{ flex: 1 }}><Text style={s.linkT}>Kechki tahlil va ertangi 3 ta</Text><Text style={s.dim}>har kuni {l?.evening ?? '20:30'} da eslatadi</Text></View><Text style={s.dim}>›</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={() => router.push('/hayot/hafta')} style={[s.link, { flex: 1 }]} accessibilityRole="button"><Text style={s.linkT}>Hafta ›</Text></Pressable>
          <Pressable onPress={() => router.push('/vazifalar')} style={[s.link, { flex: 1 }]} accessibilityRole="button">
            <Text style={s.linkT}>Eslatmalar{todo?.total ? ` · ${todo.done}/${todo.total}` : ''} ›</Text>
          </Pressable>
        </View>
      </Screen>

      {toast ? (
        <View style={s.toast}>
          <Text style={{ flex: 1, color: C.text, fontSize: 14, fontFamily: FONT_UI.r }}>{toast.text}</Text>
          <Pressable onPress={() => { life.unlog(toast.id); setToast(null); }} hitSlop={10}><Text style={{ color: C.gold, fontFamily: FONT_UI.b }}>Bekor</Text></Pressable>
        </View>
      ) : null}
      <ActSheet act={sheet ? l?.acts.find((a) => a.id === sheet.id) ?? null : null} today={sheet ? mins[sheet.id] ?? 0 : 0} day={today} onClose={() => setSheet(null)} />
    </View>
  );
}

function Elapsed({ start }: { start: number }) {
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, []);
  const sec = Math.floor((Date.now() - start) / 1000);
  return <Text style={{ color: C.dim }}>· {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</Text>;
}

function Ring({ done, all }: { done: number; all: number }) {
  const r = 24, c = 2 * Math.PI * r, p = all ? done / all : 0;
  return (
    <View style={{ width: 58, height: 58, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${all} dan ${done} bajarildi`}>
      <Svg width={58} height={58} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={29} cy={29} r={r} stroke={C.subtle2} strokeWidth={5} fill="none" />
        <Circle cx={29} cy={29} r={r} stroke={C.gold} strokeWidth={5} fill="none" strokeDasharray={`${c * p} ${c}`} strokeLinecap="round" />
      </Svg>
      <Text style={{ color: C.text, fontSize: 14, fontFamily: FONT_UI.b }}>{all ? `${Math.round(p * 100)}%` : '—'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  h1: { fontFamily: FONT_INSCR, fontSize: 34, color: C.gold },
  sub: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.r },
  dayBtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: C.cardBorder, alignItems: 'center', justifyContent: 'center' },
  dayBtnT: { color: C.text, fontSize: 18, marginTop: -2 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 16, padding: 16, gap: 10, marginTop: 12 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  h2: { fontFamily: FONT_INSCR, fontSize: 22, color: C.text },
  dim: { color: C.dim, fontSize: 12, fontFamily: FONT_UI.r },
  empty: { height: 52, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  emptyT: { color: C.gold, fontSize: 15, fontFamily: FONT_UI.sb },
  topRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 },
  num: { width: 20, fontFamily: FONT_INSCR, fontSize: 20, color: C.gold, textAlign: 'center' },
  topT: { flex: 1, color: C.text, fontSize: 16, fontFamily: FONT_UI.r },
  strike: { color: C.dim, textDecorationLine: 'line-through' },
  box: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.6, borderColor: C.subtle2, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.gold, borderColor: C.gold },
  tick: { color: C.bg, fontSize: 15, fontFamily: FONT_UI.b },
  timer: { marginTop: 12, padding: 12, paddingLeft: 16, borderRadius: 16, borderWidth: 1, borderColor: C.gold, backgroundColor: C.goldSoft, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pulse: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.gold },
  stop: { height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: C.gold, justifyContent: 'center' },
  stopT: { color: C.bg, fontSize: 13, fontFamily: FONT_UI.b },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipT: { color: C.text, fontSize: 14, fontFamily: FONT_UI.r },
  chipM: { color: C.dim, fontSize: 12, fontFamily: FONT_UI.r },
  logRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  link: { marginTop: 12, minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: C.cardBorder, flexDirection: 'row', alignItems: 'center', gap: 8 },
  linkT: { color: C.text, fontSize: 15, fontFamily: FONT_UI.sb },
  past: { marginTop: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: C.gold, backgroundColor: C.goldSoft, flexDirection: 'row', alignItems: 'center', gap: 8 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 100, padding: 14, borderRadius: 14, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.goldSoft, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
