/** quran-settings.tsx — Sozlamalar → Qur'on (oflayn): matn va ovozni telefonga yuklash, holat, o'chirish. */
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { C } from '@/core/theme';
import { audioCount, savedCount, savedMB } from '@/features/health/quran';
import { quranDL, useQuranDL } from '@/features/health/quran-dl';
import { L } from '@/features/life/parts';

export function QuranDownloads() {
  const d = useQuranDL();
  const [, re] = useState(0);
  useEffect(() => { re((x) => x + 1); }, [d.ready, d.kind]);
  const txt = savedCount(), aud = audioCount();
  const busy = !!d.kind;
  const mb = (b: number) => (b / 1048576).toFixed(1);
  return (
    <View style={{ gap: 10 }}>
      <Text style={L.txt}>Telefonda: matn va tarjima <Text style={{ fontWeight: '700' }}>{txt}/114</Text> · ovoz <Text style={{ fontWeight: '700' }}>{aud}/114</Text> sura · {savedMB()} MB</Text>
      {busy ? (
        <View style={{ gap: 6 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.subtle2 }}><View style={{ width: `${(d.ready / 114) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C.gold }} /></View>
          <Text style={[L.dim, { color: C.gold }]}>{d.kind === 'text' ? 'Matn' : 'Ovoz'}: {d.ready}/114 tayyor{d.failed ? ` · ${d.failed} xato` : ''}</Text>
          {d.active.map((a) => (
            <Text key={a.s} style={L.dim}>↓ {a.s}-sura{a.total > 0 ? ` · ${mb(a.bytes)}/${mb(a.total)} MB` : a.bytes ? ` · ${mb(a.bytes)} MB` : ' · boshlanmoqda…'}</Text>
          ))}
          <Text style={L.dim}>Ilovani ochiq qoldiring — ekran o'chmaydi. Boshqa bo'limga o'tsangiz ham davom etadi.</Text>
          <Pressable onPress={quranDL.stop} style={[L.seg, { borderColor: C.red }]}><Text style={[L.segT, { color: C.red }]}>To'xtatish</Text></Pressable>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {txt < 114 && <Pressable onPress={quranDL.text} style={[L.seg, { borderColor: C.gold }]}><Text style={[L.segT, { color: C.gold }]}>Matn va tarjima (~10 MB)</Text></Pressable>}
          {aud < 114 && <Pressable onPress={() => Alert.alert("Qur'on ovozi", "Mishari al-Afasy, 114 sura, taxminan 1 GB. Wi-Fi'da yuklang. Davom etamizmi?", [{ text: 'Bekor', style: 'cancel' }, { text: 'Yuklash', onPress: quranDL.audio }])}
            style={[L.seg, { borderColor: C.gold }]}><Text style={[L.segT, { color: C.gold }]}>Ovoz — butun Qur'on (~1 GB)</Text></Pressable>}
        </View>
      )}
      {d.msg ? <Text style={[L.dim, { color: d.failed ? C.red : '#6FBF8E' }]}>{d.msg}</Text> : null}
      {d.err ? <Text style={[L.dim, { color: C.red }]} selectable>Birinchi xato: {d.err}</Text> : null}
    </View>
  );
}
