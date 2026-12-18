/**
 * Suralar — 114 sura ro'yxati: qidirish (nom yoki raqam), Makkiy/Madaniy, oyatlar soni,
 *   ovozi telefonda borligi, hozir o'ynayotgani. Bossangiz — sura sahifasi.
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { VERSES } from '@/features/health/model';
import { audioSaved, suraInfo, surahNames, type SuraInfo } from '@/features/health/quran';
import { useSura } from '@/features/health/sura-player';
import { L } from '@/features/life/parts';

const norm = (s: string) => s.toLowerCase().replace(/[-'ʼʻ`‘’\s]/g, '');

export default function Suralar() {
  const { top, bottom } = useSafeAreaInsets();
  const pl = useSura();
  const [info, setInfo] = useState<(SuraInfo | null)[]>([]);
  const [names, setNames] = useState<string[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => {
    surahNames().then(async (n) => {
      setNames(n);
      setInfo(await Promise.all(Array.from({ length: 114 }, (_, i) => suraInfo(i + 1))));
    });
  }, []);
  const rows = useMemo(() => {
    const all = Array.from({ length: 114 }, (_, i) => i + 1);
    const k = norm(q);
    if (!k) return all;
    if (/^\d+$/.test(k)) return all.filter((n) => String(n).startsWith(k));
    return all.filter((n) => norm(names[n - 1] ?? '').includes(k) || norm(info[n - 1]?.meaning ?? '').includes(k));
  }, [q, names, info]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={rows}
        keyExtractor={(n) => String(n)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: top + 8, paddingHorizontal: 20, paddingBottom: bottom + 40 }}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable onPress={() => router.back()} style={L.back} accessibilityLabel="Orqaga"><Text style={{ color: C.text, fontSize: 22, marginTop: -2 }}>‹</Text></Pressable>
              <Text style={{ fontFamily: FONT_INSCR, fontSize: 30, color: C.gold }}>Suralar</Text>
            </View>
            <TextInput value={q} onChangeText={setQ} placeholder="Qidirish: Mulk, Yosin yoki 67" placeholderTextColor={C.dim} style={L.input} autoCorrect={false} clearButtonMode="while-editing" />
          </View>
        }
        renderItem={({ item: n }) => {
          const i = info[n - 1];
          const now = pl.sura === n && (pl.playing || pl.dur > 0);
          return (
            <Pressable onPress={() => router.push({ pathname: '/salomatlik/sura', params: { s: String(n) } })}
              style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.cardBorder }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: now ? C.gold : C.subtle2, backgroundColor: now ? C.goldSoft : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: now ? C.gold : C.dim, fontSize: 13, fontFamily: FONT_UI.b }}>{n}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: C.text, fontSize: 16, fontFamily: FONT_UI.sb }}>{names[n - 1] ?? `${n}-sura`}{now ? (pl.playing ? '  ▶' : '  ❚❚') : ''}</Text>
                <Text style={L.dim} numberOfLines={1}>{[i?.meaning, i ? (i.place === 'madinah' ? 'Madaniy' : 'Makkiy') : null, `${VERSES[n - 1]} oyat`, audioSaved(n) ? '⬇ telefonda' : null].filter(Boolean).join(' · ')}</Text>
              </View>
              {i?.arabic ? <Text style={{ color: C.text, fontSize: 20 }}>{i.arabic}</Text> : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}
