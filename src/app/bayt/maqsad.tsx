/**
 * Maqsad — Maqsad fondi navbat bilan: avval qarz (to'langani), keyin jamg'armalar (Umra va h.k.).
 *   Qarz bor davrda kirim 50/20/25/5 bo'linadi (Nafs'dan 10% Maqsadga). To'lov: Xarajat → Maqsad → "Qarz".
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { C, FONT_UI } from '@/core/theme';
import { Bar, Card, T } from '@/core/ui/kit';
import { COLOR, fmt, goalsApi, type Goal } from '@/features/bayt/api';
import { Head, Page } from '@/features/bayt/ui';

export default function Maqsad() {
  const [items, setItems] = useState<Goal[] | null>(null);
  const [debt, setDebt] = useState(false);
  const [fund, setFund] = useState(0);
  const [err, setErr] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'qarz' | 'saving'>('saving');
  const [target, setTarget] = useState('');
  const [adding, setAdding] = useState(false);

  const run = (b?: Parameters<typeof goalsApi>[0]) => goalsApi(b).then((r) => { setItems(r.items); setDebt(r.debt_open); setFund(r.summary.maqsad); setErr(''); })
    .catch((e) => setErr(String(e.message ?? e)));
  useEffect(() => { run(); }, []);

  const add = async () => {
    const t = parseInt(target.replace(/\D/g, ''), 10);
    if (!title.trim() || !t) return;
    await run({ action: 'add', title: title.trim(), kind, target: t });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setTitle(''); setTarget(''); setAdding(false);
  };
  const tpl = (t: string, k: 'qarz' | 'saving') => { setTitle(t); setKind(k); setAdding(true); };
  const move = async (g: Goal, i: number) => {
    if (i <= 0 || !items) return;
    const p = items[i - 1];
    await goalsApi({ action: 'update', id: g.id, ord: p.ord });
    await run({ action: 'update', id: p.id, ord: g.ord === p.ord ? p.ord + 1 : g.ord });
  };

  return (
    <Page>
      <Head title="Maqsad" close />
      <Card style={{ gap: 6 }}>
        <T size={13} bold color={COLOR.maqsad}>Maqsad fondi</T>
        <T size={24} bold>{fmt(fund)} so'm</T>
        <T dim size={13}>{debt ? 'Qarz bor: har kirimdan 25% Maqsadga (Nafs 20%). Qarz yopilgach — 15% / 30%.' : 'Har kirimdan 15% Maqsadga.'}</T>
        <T dim size={12}>Fond navbat bilan to'ladi: yuqoridagi maqsad birinchi.</T>
      </Card>

      {err ? <T size={13} color={C.red}>{err}</T> : null}

      {items?.map((g, i) => {
        const pct = g.target ? g.done / g.target : 0;
        return (
          <Card key={g.id} style={{ gap: 8 }}>
            <View style={s.row}>
              <Pressable onPress={() => move(g, i)} hitSlop={8} style={s.num} accessibilityLabel="Navbatda yuqoriga"><Text style={s.numT}>{i + 1}</Text></Pressable>
              <View style={{ flex: 1 }}>
                <T size={16} bold>{g.title}</T>
                <T dim size={12}>{g.kind === 'qarz' ? "Qarz — to'langani" : "Jamg'arma"}</T>
              </View>
              <T size={13} bold color={pct >= 1 ? '#6FBF8E' : C.text}>{Math.round(pct * 100)}%</T>
            </View>
            <Bar value={Math.min(pct, 1)} color={g.kind === 'qarz' ? COLOR.nafs : COLOR.maqsad} />
            <T dim size={13}>{fmt(g.done)} / {fmt(g.target)} so'm · qoldi {fmt(g.left)}</T>
            {g.kind === 'qarz' && g.left > 0 && (
              g.ready > 0
                ? <Pressable onPress={() => router.push('/bayt/xarajat')}><T size={13} color={COLOR.maqsad}>To'lashga tayyor: {fmt(g.ready)} so'm — to'lasangiz: Xarajat → Maqsad → "Qarz" ›</T></Pressable>
                : <T dim size={12}>Fondda hali pul yo'q — keyingi kirimdan 25% shu yerga</T>
            )}
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {pct >= 1 && <Text style={{ color: '#6FBF8E', paddingVertical: 4 }} onPress={() => run({ action: 'done', id: g.id })}>✓ Bajarildi (ro'yxatdan olish)</Text>}
              <Text style={{ color: C.dim, paddingVertical: 4 }} onPress={() => Alert.alert(g.title, "O'chirilsinmi?", [{ text: 'Bekor', style: 'cancel' }, { text: "O'chirish", style: 'destructive', onPress: () => run({ action: 'delete', id: g.id }) }])}>O'chirish</Text>
            </View>
          </Card>
        );
      })}
      {items && items.length > 1 && <T dim size={12}>Raqamni bossangiz — maqsad navbatda bir pog'ona yuqoriga.</T>}

      {adding ? (
        <Card style={{ gap: 10 }}>
          <TextInput value={title} onChangeText={setTitle} placeholder="Nomi (masalan: Umra)" placeholderTextColor={C.dim} style={s.input} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([['qarz', 'Qarz'], ['saving', "Jamg'arma"]] as const).map(([k, t]) => (
              <Pressable key={k} onPress={() => setKind(k)} style={[s.seg, kind === k && s.segOn]}><Text style={[s.segT, kind === k && { color: C.text }]}>{t}</Text></Pressable>
            ))}
          </View>
          <TextInput value={target} onChangeText={setTarget} placeholder="Summa, so'm (masalan: 6 300 000)" placeholderTextColor={C.dim} keyboardType="number-pad" style={s.input} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => setAdding(false)} style={s.seg}><Text style={s.segT}>Bekor</Text></Pressable>
            <Pressable onPress={add} style={[s.seg, { backgroundColor: COLOR.maqsad, borderColor: COLOR.maqsad }]}><Text style={[s.segT, { color: C.bg, fontFamily: FONT_UI.b }]}>Qo'shish</Text></Pressable>
          </View>
        </Card>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {!items?.some((g) => g.kind === 'qarz') && <Pressable onPress={() => tpl('Qarz', 'qarz')} style={s.seg}><Text style={s.segT}>+ Qarz</Text></Pressable>}
          {!items?.some((g) => g.title === 'Umra') && <Pressable onPress={() => tpl('Umra', 'saving')} style={s.seg}><Text style={s.segT}>+ Umra</Text></Pressable>}
          <Pressable onPress={() => tpl('', 'saving')} style={s.seg}><Text style={s.segT}>+ Boshqa</Text></Pressable>
        </View>
      )}
    </Page>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  num: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: C.cardBorder, alignItems: 'center', justifyContent: 'center' },
  numT: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.b },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, color: C.text, paddingHorizontal: 14, fontSize: 15, fontFamily: FONT_UI.r },
  seg: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: C.cardBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  segOn: { borderColor: COLOR.maqsad, backgroundColor: COLOR.maqsad + '26' },
  segT: { color: C.dim, fontSize: 14, fontFamily: FONT_UI.r },
});
