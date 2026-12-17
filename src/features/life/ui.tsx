/**
 * ui.tsx — hayot nazorati umumiy qismlari: soha nuqtasi, ish varag'i (vaqt yozish/taymer/tahrir).
 */
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dayKey } from '@/core/date';
import { C, FONT_UI } from '@/core/theme';
import { AREAS, areaOf, fmtMin, type Act, type Area } from '@/features/life/model';
import { life } from '@/features/life/store';

export const Dot = ({ area, size = 10 }: { area: Area; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: areaOf(area).color }} />
);

export function AreaBar({ mins, height = 10 }: { mins: Record<Area, number>; height?: number }) {
  const tot = Object.values(mins).reduce((a, b) => a + b, 0);
  if (!tot) return <View style={{ height, borderRadius: height / 2, backgroundColor: C.subtle2 }} />;
  return (
    <View style={{ flexDirection: 'row', height, borderRadius: height / 2, overflow: 'hidden', gap: 2 }} accessibilityLabel="Sohalar bo'yicha vaqt">
      {AREAS.filter((a) => mins[a.id] > 0).map((a) => <View key={a.id} style={{ flex: mins[a.id], backgroundColor: a.color }} />)}
    </View>
  );
}

const QUICK = [15, 30, 45, 60, 90];

/** Ish varag'i: tez vaqt qo'shish, taymer, bugungi vaqtni tuzatish, soha va odatdagi vaqtni o'zgartirish. */
export function ActSheet({ act, today, day, onClose }: { act: Act | null; today: number; day?: string; onClose: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const [own, setOwn] = useState('');
  const [fix, setFix] = useState('');
  const [title, setTitle] = useState('');
  useEffect(() => { setOwn(''); setFix(''); setTitle(act?.title ?? ''); }, [act]);
  if (!act) return null;
  const add = (m: number) => { if (m > 0) { life.log(act.id, m, day); life.saveAct({ ...act, usual: m }); } onClose(); };
  const saveMeta = (p: Partial<Act>) => life.saveAct({ ...act, ...p });
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.dim} onPress={onClose} accessibilityLabel="Yopish" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap} pointerEvents="box-none">
        <View style={[s.sheet, { paddingBottom: bottom + 16 }]}>
          <View style={s.grip} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Dot area={act.area} size={12} />
              <TextInput value={title} onChangeText={setTitle} onEndEditing={() => title.trim() && saveMeta({ title: title.trim() })}
                style={s.title} accessibilityLabel="Ish nomi" />
              <Text style={s.dimT}>bugun {fmtMin(today)}</Text>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={s.label}>Vaqt qo'shish</Text>
              <View style={s.row}>
                {QUICK.map((m) => (
                  <Pressable key={m} onPress={() => add(m)} style={[s.chip, m === act.usual && s.chipOn]} accessibilityRole="button">
                    <Text style={[s.chipT, m === act.usual && { color: C.text, fontFamily: FONT_UI.b }]}>+{m}</Text>
                  </Pressable>
                ))}
                <TextInput value={own} onChangeText={setOwn} onSubmitEditing={() => add(parseInt(own, 10) || 0)} placeholder="daq" placeholderTextColor={C.dim}
                  keyboardType="number-pad" returnKeyType="done" style={[s.chip, s.num]} accessibilityLabel="Boshqa daqiqa" />
              </View>
            </View>

            {!day || day === dayKey() ? (
              <Pressable onPress={() => { life.startTimer(act.id); onClose(); }} style={s.timer} accessibilityRole="button">
                <Text style={s.timerT}>▶  Taymerni boshlash</Text>
              </Pressable>
            ) : null}

            {today > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={s.label}>Bugungi vaqtni tuzatish</Text>
                <View style={s.row}>
                  <TextInput value={fix} onChangeText={setFix} placeholder={String(today)} placeholderTextColor={C.dim} keyboardType="number-pad"
                    style={[s.chip, s.num, { width: 90 }]} accessibilityLabel="Bugungi daqiqa" />
                  <Pressable onPress={() => { life.setMinutes(act.id, parseInt(fix, 10) || 0, day); onClose(); }} style={s.chip}><Text style={s.chipT}>Saqlash</Text></Pressable>
                  <Pressable onPress={() => { life.setMinutes(act.id, 0, day); onClose(); }} style={s.chip}><Text style={[s.chipT, { color: C.red }]}>Bugungini o'chirish</Text></Pressable>
                </View>
              </View>
            )}

            <View style={{ gap: 8 }}>
              <Text style={s.label}>Soha</Text>
              <View style={s.row}>
                {AREAS.map((a) => (
                  <Pressable key={a.id} onPress={() => saveMeta({ area: a.id })} style={[s.chip, act.area === a.id && { borderColor: a.color }]} accessibilityRole="button" accessibilityState={{ selected: act.area === a.id }}>
                    <Text style={[s.chipT, act.area === a.id && { color: a.color, fontFamily: FONT_UI.b }]}>{a.title}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <Pressable onPress={() => { saveMeta({ hidden: !act.hidden }); onClose(); }} style={{ alignSelf: 'flex-start', paddingVertical: 8 }}>
              <Text style={[s.chipT, { color: act.hidden ? C.gold : C.dim }]}>{act.hidden ? "Ro'yxatga qaytarish" : "Ro'yxatdan yashirish (tashlandi)"}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  dim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(5,7,10,0.55)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: C.goldSoft, paddingHorizontal: 20, paddingTop: 10, maxHeight: '88%' },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.subtle2, marginBottom: 12 },
  title: { flex: 1, color: C.text, fontSize: 20, fontFamily: FONT_UI.b, paddingVertical: 4 },
  dimT: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.r },
  label: { fontSize: 12, letterSpacing: 1.2, color: C.dim, fontFamily: FONT_UI.sb, textTransform: 'uppercase' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, minWidth: 56, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center' },
  chipOn: { borderColor: C.gold, backgroundColor: C.goldSoft },
  chipT: { color: C.dim, fontSize: 14, fontFamily: FONT_UI.r },
  num: { color: C.text, fontSize: 15, textAlign: 'center', width: 70, fontFamily: FONT_UI.r },
  timer: { height: 52, borderRadius: 26, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  timerT: { color: C.bg, fontSize: 16, fontFamily: FONT_UI.b },
});
