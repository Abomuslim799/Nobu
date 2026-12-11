/**
 * fix-sheet.tsx — tarjima xatboshisi: tepada asli, pastda tahrirlanadigan tarjima.
 *   Nusxalash · Asliga qaytarish (tuzatishni olib tashlash) · Saqlash — serverga yoziladi, PDF qayta yig'ilganda kiradi.
 */

import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';

import { C, FONT_UI, PAD } from '@/core/theme';
import { LX } from '@/core/ui/lux';
import { BLUE } from '@/features/library/tarjima-ui';
import { ERR_NAMES } from '@/features/library/translate';

interface Props {
  orig: string; text: string; fixed?: boolean; flag?: string | null; bottom: number;
  onSave: (fix: string) => Promise<void>; onClose: () => void;
}

export function FixSheet({ orig, text, fixed, flag, bottom, onSave, onClose }: Props) {
  const [v, setV] = useState(text);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const save = async (fix: string) => {
    setBusy(true); setErr('');
    try { await onSave(fix); onClose(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap} pointerEvents="box-none">
      <Animated.View entering={SlideInDown.duration(280)} exiting={SlideOutDown.duration(200)} style={[s.sheet, { paddingBottom: bottom + 14 }]}>
        <View style={s.grab} />
        <ScrollView style={{ maxHeight: 180 }} keyboardShouldPersistTaps="handled">
          <Text style={[s.label, { color: BLUE }]}>ASLI</Text>
          <Text selectable style={s.orig}>{orig}</Text>
        </ScrollView>
        {flag ? <Text style={[LX.dim, { color: '#E59A7A' }]}>Avtomatik tekshiruv: {ERR_NAMES[flag] ?? flag}</Text> : null}
        <Text style={[s.label, { color: C.gold }]}>{fixed ? 'TUZATILGAN TARJIMA' : 'TARJIMA — TUZATISH'}</Text>
        <TextInput value={v} onChangeText={setV} multiline style={s.input} placeholderTextColor={C.dim}
          placeholder="Tuzatilgan tarjimani yozing yoki joylang" textAlignVertical="top" />
        {!!err && <Text style={{ color: C.red, fontSize: 13 }}>{err}</Text>}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable style={s.btn} onPress={async () => { await Clipboard.setStringAsync(v); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            <Text style={s.btnText}>{copied ? 'Nusxalandi ✓' : 'Nusxalash'}</Text>
          </Pressable>
          <Pressable style={s.btn} disabled={!fixed || busy} onPress={() => save('')}>
            <Text style={[s.btnText, { color: fixed ? C.text : C.dim }]}>Asliga qaytarish</Text>
          </Pressable>
          <Pressable style={[s.btn, { backgroundColor: C.gold, borderColor: C.gold }]} disabled={busy || !v.trim() || v.trim() === text.trim()}
            onPress={() => save(v.trim())}>
            {busy ? <ActivityIndicator color={C.bg} /> : <Text style={[s.btnText, { color: C.bg, fontFamily: FONT_UI.b }]}>Saqlash</Text>}
          </Pressable>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' },
  sheet: { gap: 10, paddingHorizontal: PAD, paddingTop: 10, backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    borderWidth: 1, borderColor: C.goldSoft },
  grab: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: C.subtle2, marginBottom: 4 },
  label: { fontSize: 11, letterSpacing: 1.2, fontFamily: FONT_UI.sb, marginBottom: 4 },
  orig: { color: C.text, opacity: 0.85, fontSize: 15, lineHeight: 22, fontFamily: FONT_UI.r },
  input: { minHeight: 96, maxHeight: 220, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: C.goldSoft, backgroundColor: C.codeBg,
    color: C.text, fontSize: 16, lineHeight: 23, fontFamily: FONT_UI.r },
  btn: { flex: 1, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.subtle2, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: C.text, fontSize: 13, fontFamily: FONT_UI.sb },
});
