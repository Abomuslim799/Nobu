/**
 * vazifalar/index.tsx — Vazifalar: Bugun / Ertaga / Keyinroq.
 *   Bitta qatorga yozib qo'shish ("18:00 sport", "ertaga 9:30 hisobot") — vaqt bo'lsa eslatma o'zi qo'yiladi.
 *   Doira — belgilash; qator — tafsilot; chapga surish — o'chirish; o'ngga surish — ertaga.
 *   Kunlik reja (eski kundalikdagi haftalik reja) har kuni o'zi paydo bo'ladi.
 */
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { dayKey } from '@/core/date';
import { C, FONT_UI } from '@/core/theme';
import { Screen } from '@/core/ui/kit';
import { Head, Icon, RoundBtn, enter } from '@/core/ui/lux';
import { LISTS, addDays, parseQuick, sortTodos, uid, type Todo } from '@/features/todo/model';
import { TodoSheet, blank, type SheetResult } from '@/features/todo/sheet';
import { useTodos } from '@/features/todo/store';

type Tab = 'today' | 'tomorrow' | 'later';
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const DAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];

export default function Vazifalar() {
  const { d, note, add, update, toggle, remove, saveRoutine, removeRoutine } = useTodos();
  const [tab, setTab] = useState<Tab>('today');
  const [text, setText] = useState('');
  const [open, setOpen] = useState<Todo | null>(null);
  const [showDone, setShowDone] = useState(false);
  const today = dayKey(), tomorrow = addDays(today, 1);
  const now = new Date();

  const view = useMemo(() => {
    const all = d?.todos ?? [];
    const of = (t: Tab) => all.filter((x) => (t === 'today' ? x.day === today : t === 'tomorrow' ? x.day === tomorrow : x.day === null));
    const cur = of(tab);
    return {
      counts: { today: of('today').filter((x) => !x.done).length, tomorrow: of('tomorrow').filter((x) => !x.done).length, later: of('later').filter((x) => !x.done).length },
      late: tab === 'today' ? all.filter((x) => !x.done && x.day && x.day < today && !x.routine).sort(sortTodos) : [],
      routine: cur.filter((x) => x.routine && !x.done).sort(sortTodos),
      tasks: cur.filter((x) => !x.routine && !x.done).sort(sortTodos),
      done: cur.filter((x) => x.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
      ring: of('today'),
    };
  }, [d, tab, today, tomorrow]);

  const submit = () => {
    const q = parseQuick(text, today);
    if (!q.title) return;
    const day = tab === 'today' ? q.day : tab === 'tomorrow' && q.day === today ? tomorrow : tab === 'later' && q.day === today ? null : q.day;
    add(q.title, day, q.time);
    setText('');
  };

  const onSave = ({ todo, repeat, days }: SheetResult) => {
    const r = d?.routines.find((x) => x.id === todo.routine);
    if (repeat === 'none') {
      if (r) removeRoutine(r.id);                       // takrorlash o'chirildi — bu nusxa oddiy vazifa bo'lib qoladi
      update({ ...todo, routine: undefined, id: r ? uid() : todo.id, created: todo.created || Date.now() });
      if (r) remove(todo.id);
    } else {
      if (!r && todo.created) remove(todo.id);          // oddiy vazifa kunlik rejaga aylandi
      saveRoutine({ id: r?.id ?? uid(), title: todo.title, days, time: todo.time, remind: todo.remind, list: todo.list, created: r?.created ?? Date.now() });
    }
    setOpen(null);
  };

  const ringDone = view.ring.filter((x) => x.done).length, ringAll = view.ring.length;

  return (
    <Screen>
      <Head title="Vazifalar" sub={`${DAYS[now.getDay()]}, ${now.getDate()}-${MONTHS[now.getMonth()]}`}
        right={<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Ring done={ringDone} all={ringAll} />
          <RoundBtn icon="back" label="Orqaga" onPress={() => router.back()} />
        </View>} />

      {note ? <Text style={s.note}>{note}</Text> : null}

      <Animated.View entering={enter(0)} style={s.seg} accessibilityRole="tablist">
        {([['today', 'Bugun'], ['tomorrow', 'Ertaga'], ['later', 'Keyinroq']] as const).map(([k, t]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[s.segB, tab === k && s.segOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <Text style={[s.segT, tab === k && { color: C.text, fontFamily: FONT_UI.b }]}>{t}{view.counts[k] ? ` · ${view.counts[k]}` : ''}</Text>
          </Pressable>
        ))}
      </Animated.View>

      <View style={s.add}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={submit} returnKeyType="done" blurOnSubmit={false}
          placeholder="Vazifa yozing… masalan: 18:00 sport" placeholderTextColor={C.dim} style={s.addIn} accessibilityLabel="Yangi vazifa" />
        <Pressable onPress={() => (text.trim() ? submit() : setOpen(blank(tab === 'today' ? today : tab === 'tomorrow' ? tomorrow : null)))}
          style={s.addB} accessibilityRole="button" accessibilityLabel="Qo'shish">
          <Icon name="plus" color={C.bg} size={22} />
        </Pressable>
      </View>
      <Text style={s.hint}>Vaqt yozsangiz — 15 daqiqa oldin eslatadi. Qatorni bossangiz — batafsil.</Text>

      {view.late.length > 0 && <Group title="Kechikkan" items={view.late} {...{ toggle, remove, update, setOpen }} late />}
      {view.routine.length > 0 && <Group title="Kunlik reja" items={view.routine} {...{ toggle, remove, update, setOpen }} />}
      {view.tasks.length > 0 && <Group title={tab === 'today' ? 'Bugun' : tab === 'tomorrow' ? 'Ertaga' : 'Keyinroq'} items={view.tasks} {...{ toggle, remove, update, setOpen }} />}
      {d && !view.late.length && !view.routine.length && !view.tasks.length && (
        <Text style={s.empty}>{view.done.length ? 'Hammasi bajarildi.' : "Bo'sh. Yuqoriga yozib qo'shing."}</Text>
      )}

      {view.done.length > 0 && (
        <View style={{ marginTop: 14 }}>
          <Pressable onPress={() => setShowDone((x) => !x)} style={s.doneH} accessibilityRole="button" accessibilityState={{ expanded: showDone }}>
            <View style={{ transform: [{ rotate: showDone ? '90deg' : '0deg' }] }}><Icon name="chevron" size={14} /></View>
            <Text style={s.doneHT}>Bajarildi · {view.done.length}</Text>
          </Pressable>
          {showDone && <Group items={view.done} {...{ toggle, remove, update, setOpen }} />}
        </View>
      )}

      {tab !== 'later' && d && d.routines.length > 0 && (
        <Text style={s.foot}>Kunlik reja: {d.routines.length} ta · biror reja qatorini bossangiz — kunlarini o'zgartirasiz</Text>
      )}

      <TodoSheet todo={open} routine={d?.routines.find((r) => r.id === open?.routine)} onClose={() => setOpen(null)} onSave={onSave}
        onDelete={(t) => { remove(t.id); setOpen(null); }} />
    </Screen>
  );
}

function Group({ title, items, toggle, remove, update, setOpen, late }: {
  title?: string; items: Todo[]; toggle: (id: string) => void; remove: (id: string) => void; update: (t: Todo) => void;
  setOpen: (t: Todo) => void; late?: boolean;
}) {
  return (
    <View style={{ marginTop: 14 }}>
      {title ? <Text style={[s.gh, late && { color: C.red }]}>{title}</Text> : null}
      <View style={s.card}>
        {items.map((t, i) => (
          <View key={t.id}>
            {i > 0 && <View style={s.sep} />}
            <Row t={t} late={late} onToggle={() => toggle(t.id)} onOpen={() => setOpen(t)} onDelete={() => remove(t.id)}
              onMove={() => update({ ...t, day: addDays(late ? dayKey() : (t.day ?? dayKey()), late ? 0 : 1) })} />
          </View>
        ))}
      </View>
    </View>
  );
}

function Row({ t, late, onToggle, onOpen, onDelete, onMove }: { t: Todo; late?: boolean; onToggle: () => void; onOpen: () => void; onDelete: () => void; onMove: () => void }) {
  const ref = useRef<{ close: () => void } | null>(null);
  const meta = [t.time, t.time && t.remind != null ? '🔔' : null, late && t.day ? `${t.day.slice(8)}.${t.day.slice(5, 7)}` : null,
    t.routine ? '↻' : null, LISTS.find((l) => l.id === t.list)?.title].filter(Boolean).join(' · ');
  return (
    <Swipeable ref={ref as never} friction={1.6} rightThreshold={60} leftThreshold={60} overshootLeft={false} overshootRight={false}
      renderRightActions={() => (
        <Pressable onPress={onDelete} style={[s.act, { backgroundColor: C.redSoft }]} accessibilityLabel="O'chirish">
          <Icon name="trash" color={C.red} size={18} /><Text style={[s.actT, { color: C.red }]}>O'chirish</Text>
        </Pressable>
      )}
      renderLeftActions={() => (t.done ? null : (
        <Pressable onPress={() => { onMove(); ref.current?.close(); }} style={[s.act, { backgroundColor: C.goldSoft }]} accessibilityLabel={late ? "Bugunga o'tkazish" : "Ertaga o'tkazish"}>
          <Text style={[s.actT, { color: C.gold }]}>{late ? 'Bugunga' : 'Ertaga'}</Text>
        </Pressable>
      ))}>
      <View style={s.row}>
        <Pressable onPress={onToggle} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: t.done }} accessibilityLabel={t.title}>
          {t.done
            ? <View style={[s.box, { backgroundColor: C.gold, borderColor: C.gold }]}><Icon name="check" color={C.bg} size={14} /></View>
            : <View style={s.box} />}
        </Pressable>
        <Pressable onPress={onOpen} style={{ flex: 1, gap: 2 }} accessibilityRole="button" accessibilityHint="Tafsilotni ochish">
          <Text style={[s.title, t.done && s.titleDone]} numberOfLines={2}>{t.title}</Text>
          {meta ? <Text style={s.meta}>{meta}</Text> : null}
        </Pressable>
      </View>
    </Swipeable>
  );
}

function Ring({ done, all }: { done: number; all: number }) {
  const r = 20, p = all ? done / all : 0;
  return (
    <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`Bugun ${all} dan ${done} bajarildi`}>
      <Svg width={48} height={48} style={{ position: 'absolute' }}>
        <Circle cx={24} cy={24} r={r} stroke={C.subtle2} strokeWidth={4} fill="none" />
        {p > 0 && <Path d={`M24 4 A20 20 0 ${p > 0.5 ? 1 : 0} 1 ${24 + r * Math.sin(2 * Math.PI * Math.min(p, 0.9999))} ${24 - r * Math.cos(2 * Math.PI * Math.min(p, 0.9999))}`}
          stroke={C.gold} strokeWidth={4} fill="none" strokeLinecap="round" />}
      </Svg>
      <Text style={{ color: C.text, fontSize: 12, fontFamily: FONT_UI.b }}>{done}/{all}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  note: { color: C.gold, fontSize: 12, marginTop: 8, fontFamily: FONT_UI.r },
  seg: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, marginTop: 12 },
  segB: { flex: 1, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.surface2 },
  segT: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.r },
  add: { flexDirection: 'row', gap: 8, marginTop: 12 },
  addIn: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1, borderColor: C.goldSoft, backgroundColor: C.card, color: C.text, paddingHorizontal: 16, fontSize: 15, fontFamily: FONT_UI.r },
  addB: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  hint: { color: C.dim, fontSize: 12, marginTop: 6, marginLeft: 16, fontFamily: FONT_UI.r },
  gh: { color: C.dim, fontSize: 12, letterSpacing: 1.5, textTransform: 'uppercase', fontFamily: FONT_UI.sb, marginBottom: 8, marginLeft: 4 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 16, overflow: 'hidden' },
  sep: { height: 1, backgroundColor: C.cardBorder, marginLeft: 50 },
  row: { minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card },
  box: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.6, borderColor: C.subtle2, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 15, fontFamily: FONT_UI.r },
  titleDone: { color: C.dim, textDecorationLine: 'line-through' },
  meta: { color: C.dim, fontSize: 12, fontFamily: FONT_UI.r },
  act: { width: 104, alignItems: 'center', justifyContent: 'center', gap: 4 },
  actT: { fontSize: 13, fontFamily: FONT_UI.sb },
  empty: { color: C.dim, textAlign: 'center', marginTop: 28, fontSize: 14 },
  doneH: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 4 },
  doneHT: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.sb },
  foot: { color: C.dim, fontSize: 12, textAlign: 'center', marginTop: 18 },
});
