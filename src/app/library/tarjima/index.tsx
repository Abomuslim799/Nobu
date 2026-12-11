/**
 * library/tarjima — PDF tarjimon: PDF tanlash → til → server tarjima qiladi (navbat, foiz) → tayyor PDF yoki ilovada o'qish.
 * Pastda — Gemini sifati (200 gaplik sinov natijasi).
 */

import * as DocumentPicker from 'expo-document-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { C, FONT_UI } from '@/core/theme';
import { Screen, T } from '@/core/ui/kit';
import { enter, GrowBar, Head, Hero, Icon, LX, RoundBtn, Sec, Tap, Tile } from '@/core/ui/lux';
import { BLUE, Seg, Steps } from '@/features/library/tarjima-ui';
import {
  downloadPdf, getEval, HEAD_MODES, health, LANG_NAMES, TERM_MODES, type Mode, listJobs, openPdf, percent, stageIndex, STAGES, uploadPdf, type EvalResult, type Job,
} from '@/features/library/translate';

const LANGS = Object.keys(LANG_NAMES);
const fmtMB = (b?: number) => (b ? `${(b / 1024 / 1024).toFixed(b > 10 * 1024 * 1024 ? 0 : 1)} MB` : '');

export default function Tarjima() {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [now, setNow] = useState<number | undefined>(undefined);   // server vaqti (telefon soati farq qilishi mumkin)
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<{ uri: string; name: string; size?: number } | null>(null);
  const [lang, setLang] = useState('uz');
  const [heads, setHeads] = useState<Mode>('tr');
  const [terms, setTerms] = useState<Mode>('tr');
  const [up, setUp] = useState<number | null>(null);
  const [ev, setEv] = useState<{ status: string; done?: number; total?: number; result: EvalResult | null } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await listJobs();
      setJobs(r.jobs); setNow(r.now); setErr('');
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    getEval().then(setEv).catch(() => {});
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  // Ish ketayotgan bo'lsa — har 5 soniyada yangilanadi
  const active = jobs?.some((j) => !['done', 'error'].includes(j.status)) || (ev && ['queued', 'running'].includes(ev.status));
  useEffect(() => {
    if (!active) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [active, load]);

  const choose = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'com.adobe.pdf'], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    setPick({ uri: a.uri, name: a.name ?? 'kitob.pdf', size: a.size ?? undefined });
  };
  const start = async () => {
    if (!pick) return choose();
    setUp(0);
    try {
      const j = await uploadPdf(pick.uri, pick.name, lang, { heads, terms }, setUp);
      setPick(null);
      await load();
      router.push(`/library/tarjima/${j.id}`);
    } catch (e) {
      Alert.alert('Yuklanmadi', e instanceof Error ? e.message : String(e));
    } finally { setUp(null); }
  };

  const running = (jobs ?? []).filter((j) => j.status !== 'done');
  const ready = (jobs ?? []).filter((j) => j.status === 'done');

  return (
    <Screen>
      <Head title="Tarjima" sub="PDF kitob → istalgan til → yangi PDF"
        right={<RoundBtn icon="back" label="Orqaga" onPress={() => router.back()} />} />

      <Animated.View entering={enter(1)}>
        <Hero>
          <Text style={LX.kicker}>YANGI TARJIMA</Text>
          <Tap onPress={choose} label="PDF tanlash" style={{ ...s.drop, ...(pick ? { borderStyle: 'solid', borderColor: C.gold } : null) }}>
            <Icon name="upload" color={C.gold} size={26} />
            <Text style={{ color: C.text, fontFamily: FONT_UI.sb, fontSize: 15, textAlign: 'center' }} numberOfLines={2}>
              {pick ? pick.name : 'PDF tanlash'}
            </Text>
            <Text style={LX.dim}>{pick ? `${fmtMB(pick.size)} · boshqasini tanlash uchun bosing` : "Hajm cheklanmagan · skaner betlar ham o'qiladi"}</Text>
          </Tap>
          <Text style={[LX.dim, { marginTop: 4 }]}>Qaysi tilga</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {LANGS.map((l) => (
              <Pressable key={l} onPress={() => setLang(l)} style={[s.chip, l === lang && s.chipOn]}>
                <Text style={[s.chipText, l === lang && { color: '#F1D9A0', fontFamily: FONT_UI.sb }]}>{LANG_NAMES[l]}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={[LX.dim, { marginTop: 4 }]}>Sarlavhalar (mavzu nomlari)</Text>
          <Seg value={heads} options={HEAD_MODES} onChange={setHeads} />
          <Text style={[LX.dim, { marginTop: 4 }]}>Atamalar</Text>
          <Seg value={terms} options={TERM_MODES} onChange={setTerms} />
          {up !== null ? (
            <View style={{ gap: 6, marginTop: 6 }}>
              <GrowBar value={up} height={6} delay={0} />
              <Text style={LX.dim}>Yuklanmoqda… {Math.round(up * 100)}%</Text>
            </View>
          ) : (
            <Tap onPress={start} label="Tarjimani boshlash" style={{ ...LX.cta, marginTop: 6, opacity: pick ? 1 : 0.55 }}>
              <Text style={LX.ctaText}>{pick ? 'Tarjimani boshlash' : 'Avval PDF tanlang'}</Text>
            </Tap>
          )}
        </Hero>
      </Animated.View>

      {!!err && <Tile><T color={C.red} size={13}>{err}</T></Tile>}
      {jobs === null && !err && <ActivityIndicator color={C.gold} style={{ marginTop: 20 }} />}

      {running.length > 0 && (
        <Animated.View entering={enter(2)} style={{ gap: 10 }}>
          <Sec title="Jarayonda" />
          {running.map((j) => <RunCard key={j.id} j={j} now={now} />)}
        </Animated.View>
      )}

      {ready.length > 0 && (
        <Animated.View entering={enter(3)} style={{ gap: 2 }}>
          <Sec title="Tayyor" />
          {ready.map((j) => <ReadyRow key={j.id} j={j} />)}
        </Animated.View>
      )}

      <Animated.View entering={enter(4)}>
        <QualityCard ev={ev} />
      </Animated.View>
    </Screen>
  );
}


function RunCard({ j, now }: { j: Job; now?: number }) {
  const pct = percent(j);
  const h = health(j, now);
  const step = `${STAGES[stageIndex(j)] ?? ''}${j.total ? ` · ${j.done ?? 0} / ${j.total}` : ''}`;
  const col = h.tone === 'ok' ? C.good : h.tone === 'wait' ? C.gold : C.red;
  return (
    <Tile onPress={() => router.push(`/library/tarjima/${j.id}`)} label={j.title} style={{ gap: 12, padding: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <Text style={[LX.value, { flex: 1 }]} numberOfLines={2}>{j.title}</Text>
        <Text style={{ color: j.status === 'error' ? C.red : C.gold, fontSize: 20, fontFamily: FONT_UI.b }}>{pct}%</Text>
      </View>
      <Steps j={j} />
      <GrowBar value={pct / 100} color={j.status === 'error' ? C.red : C.gold} />
      <Text style={LX.dim}>{step} · → {LANG_NAMES[j.lang] ?? j.lang}</Text>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: col, marginTop: 5 }} />
        <Text style={{ flex: 1, color: h.tone === 'ok' ? C.dim : col, fontSize: 12, lineHeight: 17, fontFamily: FONT_UI.r }} numberOfLines={3}>{h.text}</Text>
      </View>
    </Tile>
  );
}

function ReadyRow({ j }: { j: Job }) {
  const [busy, setBusy] = useState(false);
  const get = async () => {
    setBusy(true);
    try { await openPdf(await downloadPdf(j)); } catch (e) { Alert.alert('PDF ochilmadi', e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  };
  return (
    <View style={s.row}>
      <View style={s.spine} />
      <Pressable style={{ flex: 1, gap: 2 }} onPress={() => router.push(`/library/tarjima/${j.id}`)}>
        <Text style={{ color: C.text, fontSize: 14, fontFamily: FONT_UI.sb }} numberOfLines={2}>{j.title}</Text>
        <Text style={LX.dim}>→ {LANG_NAMES[j.lang] ?? j.lang}{j.out_pages ? ` · ${j.out_pages} bet` : ''}{j.fixes ? ` · ${j.fixes} tuzatish` : ''}</Text>
      </Pressable>
      <Pressable onPress={get} style={s.round} accessibilityLabel="PDF'ni ochish" hitSlop={4}>
        {busy ? <ActivityIndicator color={C.dim} /> : <Icon name="download" color={C.dim} size={18} />}
      </Pressable>
    </View>
  );
}

const CATS: Record<string, string> = {
  omission: "tushib qolgan", addition: "ortiqcha qo'shilgan", mistranslation: "noto'g'ri ma'no", untranslated: 'tarjima qilinmagan',
  grammar: 'grammatika', terminology: 'atama', spelling: 'imlo', style: 'uslub / kalka',
};

function QualityCard({ ev }: { ev: { status: string; done?: number; total?: number; result: EvalResult | null } | null }) {
  const [open, setOpen] = useState(false);
  const r = ev?.result;
  return (
    <Tile style={{ gap: 10, padding: 16, marginTop: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={[LX.label, { color: BLUE }]}>Gemini sifati · EN → UZ</Text>
        <Text style={LX.dim}>{r ? `${r.sentences} gap · ${r.review ? 'muharrir bilan · ' : ''}${r.date}` : ev?.status === 'running' || ev?.status === 'queued' ? `sinov: ${ev.done ?? 0}/${ev.total ?? 200}` : 'sinov kutilmoqda'}</Text>
      </View>
      {r ? (
        <>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Stat v={`${r.chrf}`} l="chrF++ ball" />
            <Stat v={`${r.errors_per_100}`} l="xato / 100 gap" sub={`jiddiy: ${r.major_per_100}`} />
            <Stat v={`${r.clean_sentences_pct}%`} l="xatosiz gaplar" />
          </View>
          {r.prev && (
            <Text style={[LX.dim, { color: C.text }]}>
              Oldingi sinovga nisbatan: chrF {r.prev.chrf} → {r.chrf} · xato {r.prev.errors_per_100} → {r.errors_per_100} · jiddiy {r.prev.major_per_100} → {r.major_per_100}
            </Text>
          )}
          <Text style={LX.dim}>
            Imlo: 1000 so'zda {r.unknown_per_1000_words} ta lug'atda yo'q so'z (professional tarjimada — {r.unknown_per_1000_words_reference})
          </Text>
          <Pressable onPress={() => setOpen(!open)} hitSlop={8}><Text style={[LX.dim, { color: C.gold }]}>{open ? 'Yopish' : 'Xato turlari va misollar ›'}</Text></Pressable>
          {open && (
            <View style={{ gap: 8 }}>
              {Object.entries(r.by_category).map(([k, n]) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={[LX.dim, { width: 130, color: C.text }]}>{CATS[k] ?? k}</Text>
                  <View style={{ flex: 1 }}><GrowBar value={n / Math.max(...Object.values(r.by_category))} color={BLUE} delay={0} /></View>
                  <Text style={[LX.dim, { width: 28, textAlign: 'right' }]}>{n}</Text>
                </View>
              ))}
              {(r.worst ?? []).slice(0, 4).map((w, i) => (
                <View key={i} style={s.sample}>
                  <Text style={[LX.dim, { color: C.text }]}>{w.en}</Text>
                  <Text style={{ color: C.red, fontSize: 13, fontFamily: FONT_UI.r }}>Gemini: {w.mt}</Text>
                  <Text style={{ color: C.good, fontSize: 13, fontFamily: FONT_UI.r }}>Professional: {w.ref}</Text>
                </View>
              ))}
            </View>
          )}
        </>
      ) : <Text style={LX.dim}>Server birinchi ishga tushganda 200 ta professional tarjimali gap bilan Gemini o'zi sinaladi.</Text>}
    </Tile>
  );
}

function Stat({ v, l, sub }: { v: string; l: string; sub?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ color: C.text, fontSize: 22, fontFamily: FONT_UI.b }}>{v}</Text>
      <Text style={{ color: C.dim, fontSize: 11, fontFamily: FONT_UI.r }}>{l}</Text>
      {sub ? <Text style={{ color: C.dim, fontSize: 11, fontFamily: FONT_UI.r }}>{sub}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  drop: { minHeight: 100, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.goldSoft, backgroundColor: C.surface2,
    alignItems: 'center', justifyContent: 'center', gap: 6, padding: 14 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: C.subtle2, backgroundColor: C.card, justifyContent: 'center' },
  chipOn: { borderColor: C.gold, backgroundColor: C.goldSoft },
  chipText: { color: C.dim, fontSize: 13, fontFamily: FONT_UI.r },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.cardBorder },
  spine: { width: 34, height: 46, borderRadius: 6, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.cardBorder, borderLeftWidth: 4, borderLeftColor: C.good },
  round: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: C.subtle2, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  sample: { gap: 3, padding: 10, borderRadius: 12, backgroundColor: C.surface2 },
});

