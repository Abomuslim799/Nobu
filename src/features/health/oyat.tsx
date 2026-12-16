/**
 * oyat.tsx — kunlik oyat: arabcha so'zlar (o'qilayotgani yoritiladi, bossangiz — shu so'z alohida),
 *   Mishari al-Afasy, takror va tezlik, Shayx tarjimasi (kirill asl; lotincha — faqat ko'rinish).
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from 'react-native';

import { C } from '@/core/theme';
import { cyr2lat, nextKey, parseKey } from '@/features/health/model';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { audioCount, audioSaved, saveAudio, downloadAll, downloadAllAudio, savedMB, getVerse, lastError, loadChapter, prefetch, savedCount, surahNames, useRecite, type Verse } from '@/features/health/quran';
import { psyDay, psyche } from '@/features/health/store';
import { Box, L, Seg } from '@/features/life/parts';

export function OyatCard({ day }: { day: string }) {
  const p = psyche.useStore();
  const key = p?.pos ?? '1:1';
  const [v, setV] = useState<Verse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tryN, setTryN] = useState(0);
  const [names, setNames] = useState<string[]>([]);
  const [goto, setGoto] = useState('');
  const r = useRecite(v ? key : null, p?.repeat ?? 3);

  useEffect(() => { surahNames().then(setNames); }, []);
  useEffect(() => {
    let live = true;
    setV(null); setErr(null);
    getVerse(key).then((x) => live && setV(x)).catch((e) => live && setErr(lastError || String(e?.message ?? e)));
    prefetch(key, 30).catch(() => {});      // keyingi 30 oyat suralari — oldindan telefonga
    return () => { live = false; };
  }, [key, tryN]);
  if (!p) return null;
  const [s, a] = key.split(':');
  const learned = p.learned.includes(key);
  const applied = p.days[day]?.applied?.includes('oyat');
  const go = (k: string) => psyche.set((x) => ({ ...x, pos: k }));

  return (
    <Box title="Oyat" right={`${names[+s - 1] ?? `${s}-sura`} · ${a}-oyat${learned ? ' · yodlangan' : ''}`}>
      {err && (
        <View style={{ gap: 6 }}>
          <Text style={L.dim}>Yuklab bo'lmadi (birinchi marta internet kerak, keyin telefonda saqlanadi).</Text>
          <Text style={[L.dim, { color: C.red }]} selectable>{err}</Text>
          <Pressable onPress={() => setTryN((n) => n + 1)} style={[L.chip, { justifyContent: 'center', borderColor: C.gold }]}><Text style={{ color: C.gold, fontWeight: '700' }}>Qayta urinish</Text></Pressable>
        </View>
      )}
      {!v && !err && <ActivityIndicator color={C.gold} />}
      {v && (
        <>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-start' }}>
            {v.words.map((w) => (
              <Pressable key={w.p} onPress={() => r.say(w.a)} accessibilityLabel={`So'z ${w.p}`}
                style={{ paddingHorizontal: 4, borderRadius: 8, backgroundColor: r.word === w.p ? C.goldSoft : 'transparent' }}>
                <Text style={{ fontSize: 30, lineHeight: 56, color: r.word === w.p ? C.gold : C.text, writingDirection: 'rtl' }}>{w.t}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Pressable onPress={() => (r.state === 'playing' ? r.stop() : r.play())} style={{ flex: 1, height: 52, borderRadius: 26, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="button">
              <Text style={{ color: C.bg, fontSize: 16, fontWeight: '700' }}>
                {r.state === 'loading' ? 'Yuklanmoqda…' : r.state === 'playing' ? `■ To'xtatish · ${r.round}/${p.repeat}` : r.state === 'error' ? 'Audio topilmadi — qayta' : '▶ Mishari al-Afasy'}
              </Text>
            </Pressable>
            <Pressable onPress={() => r.setRate(r.rate === 1 ? 0.75 : 1)} style={[L.chip, { justifyContent: 'center', width: 64 }]} accessibilityLabel="Tezlik"><Text style={L.txt}>{r.rate}×</Text></Pressable>
          </View>
          {r.state === 'error' ? <Text style={[L.dim, { color: C.red }]} selectable>{lastError}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={L.dim}>Takror:</Text>
            {[1, 3, 5, 10].map((n) => (
              <Pressable key={n} onPress={() => psyche.set((x) => ({ ...x, repeat: n }))} style={[L.chip, { minHeight: 36, paddingHorizontal: 12 }, p.repeat === n && { borderColor: C.gold }]}>
                <Text style={[L.txt, { fontSize: 13 }]}>{n}×</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[L.txt, { fontSize: 16, lineHeight: 24 }]}>{p.latin ? cyr2lat(v.tr) : v.tr}</Text>
          <Seg items={[['lat', 'Lotincha'], ['kir', 'Кириллча (asl)']]} value={p.latin ? 'lat' : 'kir'} onChange={(x) => psyche.set((y) => ({ ...y, latin: x === 'lat' }))} />
          <Text style={L.dim} onPress={() => Linking.openURL('https://quranenc.com/uz/browse/uzbek_sadiq').catch(() => {})}>
            Ma'no: Shayx Muhammad Sodiq Muhammad Yusuf tarjimasi · Manba: QuranEnc.com, versiya {v.v} ›
          </Text>
        </>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => psyDay(day, (d) => ({ ...d, applied: applied ? (d.applied ?? []).filter((x) => x !== 'oyat') : [...(d.applied ?? []), 'oyat'] }))}
          style={[L.seg, applied && L.segOn]}><Text style={[L.segT, applied && { color: C.text }]}>{applied ? '✓ Amalda' : 'Amalda qo\'lladim'}</Text></Pressable>
        <Pressable onPress={() => { psyche.set((x) => ({ ...x, learned: [...new Set([...x.learned, key])], pos: nextKey(key) })); psyDay(day, (d) => ({ ...d, oyat: key })); }}
          style={[L.seg, { borderColor: C.gold }]}><Text style={[L.segT, { color: C.gold }]}>Yodladim → keyingi</Text></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Pressable onPress={() => go(nextKey(key, -1))} style={[L.chip, { justifyContent: 'center', width: 52 }]} accessibilityLabel="Oldingi oyat"><Text style={L.txt}>‹</Text></Pressable>
        <TextInput value={goto} onChangeText={setGoto} placeholder="o'tish: 2:255" placeholderTextColor={C.dim} returnKeyType="go" style={[L.input, { flex: 1 }]}
          onSubmitEditing={() => { if (parseKey(goto)) { const [x, y] = parseKey(goto)!; go(`${x}:${y}`); setGoto(''); } }} />
        <Pressable onPress={() => go(nextKey(key))} style={[L.chip, { justifyContent: 'center', width: 52 }]} accessibilityLabel="Keyingi oyat"><Text style={L.txt}>›</Text></Pressable>
      </View>
      <Text style={L.dim}>Yodlangan: {p.learned.length} oyat. So'zni bossangiz — o'sha so'z alohida o'qiladi.</Text>
      <Downloads sura={+s} />
    </Box>
  );
}

/** Telefonga yuklab olish: butun Qur'on matni+tarjimasi, shu suraning ovozi. Hammasi Documents/quran'da qoladi. */
function Downloads({ sura }: { sura: number }) {
  const [txt, setTxt] = useState(savedCount());
  const [aud, setAud] = useState(audioSaved(sura));
  const [busy, setBusy] = useState<string | null>(null);
  const stop = useRef(false);
  useEffect(() => { setAud(audioSaved(sura)); setTxt(savedCount()); }, [sura]);
  useEffect(() => () => { stop.current = true; }, []);
  const all = async () => {
    stop.current = false;
    setBusy('0/114');
    const fail = await downloadAll((n) => setBusy(`${n}/114`), () => stop.current);
    setTxt(savedCount()); setBusy(fail ? `${fail} ta sura yuklanmadi — qayta bosing` : null);
  };
  const allAudio = async () => {
    stop.current = false;
    activateKeepAwakeAsync('quran').catch(() => {});
    setBusy('Ovoz: 0/114');
    const fail = await downloadAllAudio((n, s2) => setBusy(`Ovoz: ${n}/114 · ${s2}-sura yuklanmoqda · ${savedMB()} MB`), () => stop.current);
    deactivateKeepAwake('quran');
    setAud(audioSaved(sura)); setTxt(savedCount());
    setBusy(stop.current ? "To'xtatildi — qayta bossangiz davom etadi" : fail ? `${fail} ta sura yuklanmadi — qayta bosing (davom etadi)` : null);
  };
  const audio = async () => {
    setBusy('Ovoz yuklanmoqda…');
    try { const c = await loadChapter(sura); await saveAudio(sura, c.url); setAud(true); setBusy(null); }
    catch (e) { setBusy(`Ovoz: ${(e as Error).message}`); }
  };
  return (
    <View style={{ gap: 6, borderTopWidth: 1, borderColor: C.cardBorder, paddingTop: 10 }}>
      <Text style={L.dim}>Telefonda: matn va tarjima {txt}/114 sura · ovoz {audioCount()}/114 sura{aud ? ' (shu sura ✓)' : ''} · {savedMB()} MB</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {txt < 114 && <Pressable disabled={!!busy} onPress={all} style={[L.seg, { opacity: busy ? 0.5 : 1 }]}><Text style={L.segT}>Butun Qur'on matni (~10 MB)</Text></Pressable>}
        {!aud && <Pressable disabled={!!busy} onPress={audio} style={[L.seg, { opacity: busy ? 0.5 : 1 }]}><Text style={L.segT}>Shu sura ovozi</Text></Pressable>}
      </View>
      {audioCount() < 114 && (
        <Pressable onPress={() => (busy?.startsWith('Ovoz:') ? (stop.current = true) : !busy && allAudio())} style={[L.seg, { borderColor: C.gold }]}>
          <Text style={[L.segT, { color: C.gold }]}>{busy?.startsWith('Ovoz:') ? "To'xtatish" : "Butun Qur'on ovozi (~1 GB, Wi-Fi'da)"}</Text>
        </Pressable>
      )}
      {busy ? <Text style={[L.dim, { color: C.gold }]}>{busy}</Text> : null}
      {busy?.startsWith('Ovoz:') ? <Text style={L.dim}>Yuklanayotganda ilovani ochiq qoldiring — ekran o'chmaydi.</Text> : null}
      <Text style={L.dim}>Keyingi 30 oyat o'zi oldindan yuklanadi. Saqlangan narsa internetsiz, darhol ochiladi.</Text>
    </View>
  );
}
