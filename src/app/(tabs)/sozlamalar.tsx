/**
 * (tabs)/sozlamalar.tsx — sozlamalar guruhlab: ko'p ishlatiladiganlari ochiq, qolgani bosilganda ochiladi.
 *   Arxivlangan: kitob o'qish maqsadi (endi Bugun → Kitob), "Natijalarni tozalash" (eski progress).
 */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { exportBackup, pickBackup } from '@/core/backup';
import { BUILT, NOTE, VERSION } from '@/core/config';
import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { Button, Screen } from '@/core/ui/kit';
import { fmtMin } from '@/features/life/model';
import { life, useLife } from '@/features/life/store';
import { BackupBox, ServerLink, SpeedBox, ThemePick, VoiceCheck } from '@/features/settings/parts';
import { AudioBox } from '@/features/settings/audio';
import { QuranDownloads } from '@/features/health/quran-settings';
import { useProgress } from '@/store';

export default function Settings() {
  const { exportJSON, importJSON } = useProgress();
  const restore = async () => {
    try {
      const raw = await pickBackup();
      if (raw === null) return;
      Alert.alert('Zaxirani tiklash', 'Hozirgi natijalar fayldagisi bilan almashtiriladi.', [
        { text: 'Bekor', style: 'cancel' },
        { text: 'Tiklash', onPress: () => Alert.alert(importJSON(raw) ? 'Tiklandi ✓' : 'Fayl Farobiy zaxirasi emas') },
      ]);
    } catch (e) { Alert.alert('Xato', String(e)); }
  };

  return (
    <Screen>
      <Text style={{ fontFamily: FONT_INSCR, fontSize: 34, color: C.gold, marginBottom: 4 }}>Sozlamalar</Text>

      <Sec title="Ko'rinish" open><ThemePick /></Sec>
      <Sec title="Kun tartibi" sub="ish soati, chegaralar, kechki eslatma" open><LifeBox /></Sec>
      <Sec title="Qur'on (oflayn)" sub="matn va ovozni telefonga yuklash"><QuranDownloads /></Sec>
      <Sec title="Zaxira" sub="server va fayl">
        <BackupBox />
        {Platform.OS !== 'web' && (
          <View style={{ gap: 8, marginTop: 8 }}>
            <Text style={{ color: C.dim, fontSize: 13 }}>Fayl: haftada bir Telegram yoki iCloud'ga saqlab qo'ying.</Text>
            <Button kind="ghost" label="Zaxira faylini yuborish" onPress={() => exportBackup(exportJSON()).catch((e) => Alert.alert('Xato', String(e)))} />
            <Button kind="ghost" label="Fayldan tiklash" onPress={restore} />
          </View>
        )}
      </Sec>
      <Sec title="Ingliz tili ovozlari" sub="tezlik, telefonga saqlash"><AudioBox /></Sec>
      <Sec title="Server" sub="vidjet va AI ulanishi"><ServerLink /><VoiceCheck /></Sec>
      <Sec title="Tezlik" sub="sekinlikni topish uchun"><SpeedBox /></Sec>

      <View style={{ marginTop: 16, alignItems: 'center', gap: 2 }}>
        <Text style={{ color: C.dim, fontSize: 12 }}>v{VERSION}{BUILT ? ` · ${fmtBuilt(BUILT)}` : ''}</Text>
        {!!NOTE && <Text style={{ color: C.dim, fontSize: 11, textAlign: 'center' }}>{NOTE}</Text>}
      </View>
    </Screen>
  );
}

function Sec({ title, sub, open, children }: { title: string; sub?: string; open?: boolean; children: ReactNode }) {
  const [o, setO] = useState(!!open);
  return (
    <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 16, marginTop: 12, overflow: 'hidden' }}>
      <Pressable onPress={() => setO(!o)} style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityRole="button" accessibilityState={{ expanded: o }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.text, fontSize: 16, fontFamily: FONT_UI.b }}>{title}</Text>
          {sub && !o ? <Text style={{ color: C.dim, fontSize: 12, fontFamily: FONT_UI.r }}>{sub}</Text> : null}
        </View>
        <Text style={{ color: C.dim, fontSize: 18, transform: [{ rotate: o ? '90deg' : '0deg' }] }}>›</Text>
      </Pressable>
      {o ? <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>{children}</View> : null}
    </View>
  );
}

/** Kun tartibi: ish tugashi, chegaralar, kechki eslatma vaqti. */
function LifeBox() {
  const l = useLife();
  if (!l) return null;
  return (
    <View style={{ gap: 10 }}>
      <Row label="Ish tugash soati" value={l.workEnd} hint="HH:MM" onSave={(v) => /^\d{1,2}:\d{2}$/.test(v) && life.setLimits({ workEnd: v.padStart(5, '0') })} />
      <Row label="Kechki tahlil eslatmasi" value={l.evening ?? '20:30'} hint="HH:MM" onSave={(v) => /^\d{1,2}:\d{2}$/.test(v) && life.setLimits({ evening: v.padStart(5, '0') })} />
      <Row label="Oila, haftasiga kamida (soat)" value={String(l.minOila / 60)} num onSave={(v) => { const n = parseFloat(v.replace(',', '.')); if (n >= 0) life.setLimits({ minOila: Math.round(n * 60) }); }} />
      <Row label="Sog'liq, kuniga kamida (daqiqa)" value={String(l.minSog)} num onSave={(v) => { const n = parseInt(v, 10); if (n >= 0) life.setLimits({ minSog: n }); }} />
      <Text style={{ color: C.dim, fontSize: 12 }}>Hozir: ish {l.workEnd} gacha · Oila ≥ {fmtMin(l.minOila)}/hafta · Sog'liq ≥ {l.minSog} daq/kun</Text>
      <Pressable onPress={() => router.push('/hayot/ishlar')}><Text style={{ color: C.gold, paddingVertical: 4 }}>Ishlar ro'yxati (qo'shish, soha, yashirish) ›</Text></Pressable>
    </View>
  );
}
function Row({ label, value, hint, num, onSave }: { label: string; value: string; hint?: string; num?: boolean; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text style={{ flex: 1, color: C.text, fontSize: 15 }}>{label}</Text>
      <TextInput value={v} onChangeText={setV} onEndEditing={() => onSave(v.trim())} placeholder={hint} placeholderTextColor={C.dim}
        keyboardType={num ? 'decimal-pad' : 'numbers-and-punctuation'} returnKeyType="done"
        style={{ width: 84, height: 44, borderRadius: 12, borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.bg, color: C.text, textAlign: 'center', fontSize: 15 }} />
    </View>
  );
}

const MON = ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek'];
const fmtBuilt = (b: string) => { const [d, t] = b.split(' '); const [, m, day] = d.split('-').map(Number); return `${day}-${MON[m - 1]} ${t}`; };
