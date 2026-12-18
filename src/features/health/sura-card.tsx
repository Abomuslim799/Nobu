/** sura-card.tsx — butun surani tinglash: tanlash, o'ynash, joriy oyat, uyqu taymeri, keyingi suralar / takrorlash. */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';

import { getConfig } from '@/core/server';

import { C } from '@/core/theme';
import { VERSES } from '@/features/health/model';
import { surahNames } from '@/features/health/quran';
import { suraPlayer, useSura } from '@/features/health/sura-player';
import { Box, L } from '@/features/life/parts';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function SuraCard({ initial }: { initial: number }) {
  const s = useSura();
  const [names, setNames] = useState<string[]>([]);
  const [, tick] = useState(0);
  useEffect(() => { surahNames().then(setNames); }, []);
  useEffect(() => { if (!s.playing && !s.dur && s.sura !== initial) suraPlayer.select(initial); }, [initial]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!s.sleepAt) return; const i = setInterval(() => tick((x) => x + 1), 15000); return () => clearInterval(i); }, [s.sleepAt]);
  const name = names[s.sura - 1] ?? `${s.sura}-sura`;
  const sleepLeft = s.sleepAt ? Math.max(0, Math.ceil((s.sleepAt - Date.now()) / 60000)) : 0;

  return (
    <Box title="Sura tinglash" right="ilova ochiq turganda">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={() => suraPlayer.select(s.sura === 1 ? 114 : s.sura - 1)} style={[L.chip, { width: 48, justifyContent: 'center' }]} accessibilityLabel="Oldingi sura"><Text style={L.txt}>‹</Text></Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={[L.txt, { fontSize: 17, fontWeight: '700' }]}>{s.sura}. {name}</Text>
          <Text style={L.dim}>{VERSES[s.sura - 1]} oyat{s.verse ? ` · hozir ${s.verse}-oyat` : ''}</Text>
        </View>
        <Pressable onPress={() => suraPlayer.select(s.sura === 114 ? 1 : s.sura + 1)} style={[L.chip, { width: 48, justifyContent: 'center' }]} accessibilityLabel="Keyingi sura"><Text style={L.txt}>›</Text></Pressable>
      </View>

      <Pressable onPress={() => suraPlayer.toggle()} style={{ height: 56, borderRadius: 28, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button">
        {s.loading ? <ActivityIndicator color={C.bg} /> : <Text style={{ color: C.bg, fontSize: 17, fontWeight: '700' }}>{s.playing ? '❚❚  Pauza' : '▶  Butun surani tinglash'}</Text>}
      </Pressable>
      {s.error ? <Text style={[L.dim, { color: C.red }]} selectable>{s.error}</Text> : null}

      {s.dur > 0 && (
        <View style={{ gap: 4 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.subtle2 }}><View style={{ width: `${(s.pos / s.dur) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C.gold }} /></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={L.dim}>{mmss(s.pos)}</Text>
            <View style={{ flexDirection: 'row', gap: 18 }}>
              <Text style={{ color: C.dim, padding: 4 }} onPress={() => suraPlayer.seek(s.pos - 15)}>−15 s</Text>
              <Text style={{ color: C.dim, padding: 4 }} onPress={() => suraPlayer.seek(s.pos + 15)}>+15 s</Text>
            </View>
            <Text style={L.dim}>{mmss(s.dur)}</Text>
          </View>
        </View>
      )}

      <Text style={L.dim}>Uyqu taymeri{s.sleepAt ? ` · ${sleepLeft} daqiqadan keyin to'xtaydi (ovoz sekin pasayadi)` : ''}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {([null, 15, 30, 45, 60] as const).map((m) => {
          const on = m === null ? !s.sleepAt : false;
          return (
            <Pressable key={String(m)} onPress={() => suraPlayer.sleep(m)} style={[L.seg, { minHeight: 40 }, on && L.segOn]}>
              <Text style={[L.segT, on && { color: C.text }]}>{m === null ? "O'chiq" : `${m}`}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => suraPlayer.set({ chain: !s.chain, loop: false })} style={[L.seg, s.chain && L.segOn]}><Text style={[L.segT, s.chain && { color: C.text }]}>Keyingi suralar ham</Text></Pressable>
        <Pressable onPress={() => suraPlayer.set({ loop: !s.loop, chain: false })} style={[L.seg, s.loop && L.segOn]}><Text style={[L.segT, s.loop && { color: C.text }]}>Shu surani takrorlash</Text></Pressable>
      </View>
      <Pressable onPress={async () => { suraPlayer.pause(); const c = await getConfig(); if (c) Linking.openURL(`${c.url.replace(/\/+$/, '')}/quran?s=${s.sura}`); }}
        style={{ minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: C.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
        <Text style={{ color: C.gold, fontWeight: '700' }}>🔒 Fonda tinglash (brauzerda) ›</Text>
      </Pressable>
      <Text style={[L.dim, { textAlign: 'center' }]} onPress={async () => { suraPlayer.pause(); const c = await getConfig(); if (c) Linking.openURL(`x-safari-${c.url.replace(/\/+$/, '')}/quran?s=${s.sura}`).catch(() => {}); }}>
        Firefox'da to'xtasa — <Text style={{ color: C.gold }}>Safari'da ochish</Text>
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => router.push('/salomatlik/suralar')} style={L.seg}><Text style={L.segT}>Suralar ro'yxati</Text></Pressable>
        <Pressable onPress={() => router.push({ pathname: '/salomatlik/sura', params: { s: String(s.sura) } })} style={[L.seg, { borderColor: C.gold }]}>
          <Text style={[L.segT, { color: C.gold }]}>Matn bilan ochish ›</Text>
        </Pressable>
      </View>
      <Text style={L.dim}>Eshitilgan sura telefonga saqlanadi — keyingi safar internetsiz.</Text>
    </Box>
  );
}
