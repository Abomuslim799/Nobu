/**
 * sheet.tsx — vazifa tafsiloti (pastdan chiquvchi oyna): nom, kun, vaqt, eslatma, takrorlash, ro'yxat.
 *   Takrorlash tanlansa — vazifa kunlik rejaga aylanadi (tanlangan hafta kunlarida o'zi paydo bo'ladi).
 */
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dayKey } from '@/core/date';
import { C, FONT_UI } from '@/core/theme';
import { LISTS, REMINDS, WEEK, addDays, uid, type ListId, type Routine, type Todo } from '@/features/todo/model';

type Repeat = 'none' | 'daily' | 'days';
export interface SheetResult { todo: Todo; repeat: Repeat; days: number[] }

const fmtDay = (d: string) => { const [, m, dd] = d.split('-').map(Number); return `${dd}-${['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'][m - 1]}`; };
const okTime = (s: string) => /^([01]?\d|2[0-3])[:.][0-5]\d$/.test(s.trim());
const normTime = (s: string) => { const [h, m] = s.trim().replace('.', ':').split(':'); return `${h.padStart(2, '0')}:${m}`; };

export function TodoSheet({ todo, routine, onClose, onSave, onDelete }: {
  todo: Todo | null; routine?: Routine; onClose: () => void;
  onSave: (r: SheetResult) => void; onDelete: (t: Todo) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const today = dayKey();
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<string | null>(today);
  const [time, setTime] = useState('');
  const [remind, setRemind] = useState<number | null>(15);
  const [list, setList] = useState<ListId>('shaxsiy');
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4]);

  useEffect(() => {
    if (!todo) return;
    setTitle(todo.title); setDay(todo.day); setTime(todo.time ?? ''); setRemind(todo.remind ?? (todo.time ? 15 : null)); setList(todo.list);
    if (routine) { setRepeat(routine.days.length === 7 ? 'daily' : 'days'); setDays(routine.days); } else { setRepeat('none'); }
  }, [todo, routine]);

  if (!todo) return null;
  const tBad = time.trim() !== '' && !okTime(time);
  const save = () => {
    if (!title.trim() || tBad) return;
    const t = time.trim() ? normTime(time) : undefined;
    onSave({ todo: { ...todo, title: title.trim(), day: repeat === 'none' ? day : (day ?? today), time: t, remind: t ? remind : null, list },
      repeat, days: repeat === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : days });
  };
  const other = day && day !== today && day !== addDays(today, 1);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.dim} onPress={onClose} accessibilityLabel="Yopish" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap} pointerEvents="box-none">
        <View style={[s.sheet, { paddingBottom: bottom + 16 }]}>
          <View style={s.grip} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }}>
            <Field label="Vazifa">
              <TextInput value={title} onChangeText={setTitle} style={s.input} placeholderTextColor={C.dim} placeholder="Nima qilish kerak?" autoFocus={!todo.title} />
            </Field>
            {repeat === 'none' ? (
              <Field label="Kun">
                <View style={s.row}>
                  <Chip on={day === today} t="Bugun" onPress={() => setDay(today)} />
                  <Chip on={day === addDays(today, 1)} t="Ertaga" onPress={() => setDay(addDays(today, 1))} />
                  <Chip on={!!other} t={other ? fmtDay(day!) : 'Boshqa kun'} onPress={() => setDay(addDays(day ?? today, other ? 1 : 2))} />
                  <Chip on={day === null} t="Keyinroq" onPress={() => setDay(null)} />
                </View>
                {other && <Text style={s.hint}>Har bosishda bir kun oldinga o'tadi</Text>}
              </Field>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Field label="Vaqt" style={{ flex: 1 }}>
                <TextInput value={time} onChangeText={setTime} style={[s.input, s.time, tBad && { borderColor: C.red }]} placeholder="—:—" placeholderTextColor={C.dim}
                  keyboardType="numbers-and-punctuation" maxLength={5} />
              </Field>
              <Field label="Eslatma" style={{ flex: 2 }}>
                <View style={[s.row, !time.trim() && { opacity: 0.4 }]}>
                  {REMINDS.map((r) => <Chip key={String(r.v)} small on={remind === r.v} t={r.title} onPress={() => setRemind(r.v)} />)}
                </View>
              </Field>
            </View>
            <Field label="Takrorlash">
              <View style={s.row}>
                <Chip on={repeat === 'none'} t="Yo'q" onPress={() => setRepeat('none')} />
                <Chip on={repeat === 'daily'} t="Har kuni" onPress={() => setRepeat('daily')} />
                <Chip on={repeat === 'days'} t="Hafta kunlari" onPress={() => setRepeat('days')} />
              </View>
              {repeat === 'days' && (
                <View style={s.week}>
                  {WEEK.map((w, i) => (
                    <Pressable key={w} onPress={() => setDays((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i].sort()))}
                      style={[s.wd, days.includes(i) && s.wdOn]} accessibilityRole="checkbox" accessibilityState={{ checked: days.includes(i) }}>
                      <Text style={[s.wdT, days.includes(i) && { color: C.text, fontFamily: FONT_UI.b }]}>{w}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </Field>
            <Field label="Ro'yxat">
              <View style={s.row}>{LISTS.map((l) => <Chip key={l.id} on={list === l.id} t={l.title} onPress={() => setList(l.id)} />)}</View>
            </Field>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {todo.created > 0 && todo.title ? (
                <Pressable onPress={() => onDelete(todo)} style={s.del} accessibilityRole="button"><Text style={s.delT}>O'chirish</Text></Pressable>
              ) : null}
              <Pressable onPress={save} style={[s.save, (!title.trim() || tBad) && { opacity: 0.5 }]} accessibilityRole="button">
                <Text style={s.saveT}>Saqlash</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Yangi bo'sh vazifa (sheet uchun). */
export const blank = (day: string | null): Todo => ({ id: uid(), title: '', day, list: 'shaxsiy', done: false, created: 0 });

function Field({ label, children, style }: { label: string; children: React.ReactNode; style?: object }) {
  return <View style={[{ gap: 8 }, style]}><Text style={s.label}>{label}</Text>{children}</View>;
}
function Chip({ t, on, onPress, small }: { t: string; on: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, small && s.chipS, on && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Text style={[s.chipT, small && { fontSize: 12 }, on && { color: C.text, fontFamily: FONT_UI.b }]}>{t}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(5,7,10,0.55)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: C.goldSoft, paddingHorizontal: 20, paddingTop: 10, maxHeight: '88%' },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.subtle2, marginBottom: 12 },
  label: { fontSize: 12, letterSpacing: 1.2, color: C.dim, fontFamily: FONT_UI.sb, textTransform: 'uppercase' },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, color: C.text, paddingHorizontal: 14, fontSize: 16, fontFamily: FONT_UI.r },
  time: { fontSize: 18, fontFamily: FONT_UI.b, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, justifyContent: 'center' },
  chipS: { minHeight: 32, paddingHorizontal: 10 },
  chipOn: { borderColor: C.gold, backgroundColor: C.goldSoft },
  chipT: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.r },
  hint: { color: C.dim, fontSize: 12 },
  week: { flexDirection: 'row', gap: 6 },
  wd: { flex: 1, height: 40, borderRadius: 12, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  wdOn: { borderColor: C.gold, backgroundColor: C.goldSoft },
  wdT: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.r },
  del: { height: 52, paddingHorizontal: 18, borderRadius: 26, borderWidth: 1, borderColor: C.redSoft, justifyContent: 'center' },
  delT: { color: C.red, fontSize: 15, fontFamily: FONT_UI.sb },
  save: { flex: 1, height: 52, borderRadius: 26, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  saveT: { color: C.bg, fontSize: 16, fontFamily: FONT_UI.b },
});
