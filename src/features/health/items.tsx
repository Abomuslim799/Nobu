/**
 * items.tsx — hadis, duo, ism: foydalanuvchi o'z kitobidan kiritadi (ilovaga boshqa manbadan ko'chirilmaydi).
 *   Bugungi: belgilangani yoki eng birinchi yodlanmagani. Yodladim → ertaga keyingisi.
 */
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/core/theme';
import { KINDS, newItem, todayItem, type Item, type Kind } from '@/features/health/model';
import { psyDay, psyche } from '@/features/health/store';
import { Box, Btn, L } from '@/features/life/parts';

const ISLOM = 'https://islom.uz';

export function TodayItems({ day }: { day: string }) {
  const p = psyche.useStore();
  const [edit, setEdit] = useState<Item | null>(null);
  const [all, setAll] = useState(false);
  if (!p) return null;
  const applied = p.days[day]?.applied ?? [];
  return (
    <>
      {KINDS.map((k) => {
        const it = todayItem(p, day, k.id);
        const left = p.items.filter((x) => x.kind === k.id && !x.learned).length;
        const on = it ? applied.includes(it.id) : false;
        return (
          <Box key={k.id} title={k.title} right={`navbatda ${left}`}>
            {it ? (
              <Pressable onLongPress={() => setEdit(it)} style={{ gap: 6 }}>
                {it.arabic ? <Text style={{ color: C.text, fontSize: 24, lineHeight: 42, textAlign: 'right', writingDirection: 'rtl' }}>{it.arabic}</Text> : null}
                <Text style={[L.txt, { fontSize: 16, lineHeight: 23 }]}>{it.text}</Text>
                {it.meaning ? <Text style={[L.txt, { color: C.dim }]}>{it.meaning}</Text> : null}
                {it.tasnif ? <Text style={L.dim}>Tasnif: {it.tasnif}</Text> : null}
                {it.source ? <Text style={L.dim}>Manba: {it.source}</Text> : null}
              </Pressable>
            ) : (
              <Text style={L.dim}>Bugun uchun yozuv yo'q. Kitobingizdan kiriting.</Text>
            )}
            {it && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={() => psyDay(day, (d) => ({ ...d, items: { ...d.items, [k.id]: it.id }, applied: on ? (d.applied ?? []).filter((x) => x !== it.id) : [...(d.applied ?? []), it.id] }))}
                  style={[L.seg, on && L.segOn]}><Text style={[L.segT, on && { color: C.text }]}>{on ? '✓ Amalda' : "Amalda qo'lladim"}</Text></Pressable>
                <Pressable onPress={() => { psyDay(day, (d) => ({ ...d, items: { ...d.items, [k.id]: it.id } })); psyche.set((x) => ({ ...x, items: x.items.map((y) => (y.id === it.id ? { ...y, learned: !y.learned } : y)) })); }}
                  style={[L.seg, it.learned && L.segOn]}><Text style={[L.segT, it.learned && { color: C.text }]}>{it.learned ? '✓ Yodlandi' : 'Yodladim'}</Text></Pressable>
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Text style={{ color: C.gold, paddingVertical: 6 }} onPress={() => setEdit(newItem(k.id))}>+ Kitobdan kiritish</Text>
              <Text style={{ color: C.dim, paddingVertical: 6 }} onPress={() => Linking.openURL(ISLOM).catch(() => {})}>islom.uz ›</Text>
            </View>
          </Box>
        );
      })}
      <Pressable onPress={() => setAll(!all)} style={{ paddingVertical: 10, alignItems: 'center' }}>
        <Text style={L.dim}>{all ? 'Yopish' : `Barcha yozuvlar (${p.items.length}) ›`}</Text>
      </Pressable>
      {all && (
        <Box>
          {p.items.length === 0 && <Text style={L.dim}>Hali yozuv yo'q.</Text>}
          {p.items.slice().sort((a, b) => a.kind.localeCompare(b.kind) || a.added - b.added).map((x) => (
            <Pressable key={x.id} onPress={() => setEdit(x)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderColor: C.cardBorder }}>
              <Text style={[L.dim, { width: 44 }]}>{x.kind}</Text>
              <Text style={[L.txt, { flex: 1 }, x.learned && { color: C.dim }]} numberOfLines={1}>{x.text}</Text>
              {x.learned ? <Text style={L.dim}>✓</Text> : null}
            </Pressable>
          ))}
        </Box>
      )}
      <ItemSheet item={edit} onClose={() => setEdit(null)} />
    </>
  );
}

function ItemSheet({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const { bottom } = useSafeAreaInsets();
  const [x, setX] = useState<Item | null>(null);
  if (item && (!x || x.id !== item.id)) setX(item);
  if (!item || !x) return null;
  const exists = psyche.get()?.items.some((y) => y.id === x.id);
  const f = (k: keyof Item, label: string, multi = true, rtl = false) => (
    <View style={{ gap: 4 }}>
      <Text style={L.dim}>{label}</Text>
      <TextInput value={(x[k] as string) ?? ''} onChangeText={(t) => setX({ ...x, [k]: t })} multiline={multi}
        style={[L.input, rtl && { textAlign: 'right', writingDirection: 'rtl', fontSize: 20 }]} />
    </View>
  );
  const save = () => {
    if (!x.text.trim()) return;
    psyche.set((p) => ({ ...p, items: exists ? p.items.map((y) => (y.id === x.id ? x : y)) : [...p.items, x] }));
    onClose();
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(5,7,10,0.55)' }} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <View style={{ backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: bottom + 16, maxHeight: '90%' }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {KINDS.map((k) => (
                <Pressable key={k.id} onPress={() => setX({ ...x, kind: k.id as Kind })} style={[L.seg, x.kind === k.id && L.segOn]}>
                  <Text style={[L.segT, x.kind === k.id && { color: C.text }]}>{k.id === 'ism' ? 'Ism' : k.title}</Text>
                </Pressable>
              ))}
            </View>
            {f('arabic', 'Arabcha (ixtiyoriy)', true, true)}
            {f('text', x.kind === 'ism' ? 'Ism (masalan: Ar-Rohman)' : 'Matn')}
            {f('meaning', "Ma'nosi / izoh")}
            {x.kind === 'ism' && f('tasnif', 'Tasnif')}
            {f('source', 'Manba (kitob, sahifa)', false)}
            <Btn label="Saqlash" onPress={save} disabled={!x.text.trim()} />
            {exists && <Btn ghost label="O'chirish" onPress={() => { psyche.set((p) => ({ ...p, items: p.items.filter((y) => y.id !== x.id) })); onClose(); }} />}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
