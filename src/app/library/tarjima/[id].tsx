/**
 * library/tarjima/[id] — bitta tarjima: bosqichlar, natija (shubhali, imlo, tuzatishlar), PDF, ilovada o'qish,
 * atamalar lug'ati (tahrirlanadi) va "Tekshirish kerak" ro'yxati (asli + tuzatish).
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { Screen, T } from '@/core/ui/kit';
import { enter, GrowBar, Hero, Icon, LX, RoundBtn, Sec, Tap } from '@/core/ui/lux';
import { saveText, savedText } from '@/features/library/ebook';
import { FixSheet } from '@/features/library/fix-sheet';
import { Seg as ModeSeg, Steps } from '@/features/library/tarjima-ui';
import {
  deleteJob, downloadPdf, downloadTranslation, ebookIdOf, ERR_NAMES, fetchSegs, getJob, LANG_NAMES, openPdf, percent,
  HEAD_MODES, health, rebuildJob, setOptions, TERM_MODES, resumeJob, saveFix, saveGlossary, sharePdf, stageIndex, STAGES, type Job, type Seg, type Term,
} from '@/features/library/translate';
import { useProgress } from '@/store';

export default function TarjimaIsh() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data, saveBook } = useProgress();
  const [j, setJ] = useState<Job | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [flagged, setFlagged] = useState<Seg[] | null>(null);
  const [edit, setEdit] = useState<Seg | null>(null);

  const load = useCallback(async () => {
    try { setJ(await getJob(id)); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const live = j && !['done', 'error'].includes(j.status);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [live, load]);
  // Tayyor bo'lganda — shubhali xatboshilar
  useEffect(() => {
    if (j?.status !== 'done' || flagged) return;
    fetchSegs(j.id).then((all) => setFlagged(all.filter((x) => x.flag && x.kind !== 'img'))).catch(() => setFlagged([]));
  }, [j?.status, j?.id, flagged]);

  const run = async (label: string, f: () => Promise<unknown>) => {
    setBusy(label);
    try { await f(); } catch (e) { Alert.alert('Bajarilmadi', e instanceof Error ? e.message : String(e)); }
    setBusy('');
  };

  /** Kutubxonaga qo'shib, o'quvchida ochish (matn telefonga yuklanadi — internetsiz o'qiladi). */
  const read = () => run('read', async () => {
    if (!j) return;
    const ebook = ebookIdOf(j.id);
    if (!(await savedText(ebook)) || j.dirty || (j.fixes ?? 0) > 0) await downloadTranslation(j);
    const existing = data.books.find((b) => b.ebook === ebook);
    const lang = (['uz', 'en', 'ru'] as const).find((x) => x === j.lang) ?? 'en';
    const bookId = existing?.id ?? saveBook({ title: j.title, author: `${LANG_NAMES[j.lang] ?? j.lang} tarjimasi`, lang, ebook });
    router.push(`/library/book/${bookId}`);   // kitob sahifasi: o'qish vaqti va tahlil (Naval kabi)
  });

  if (!j) {
    return (
      <Screen>
        <RoundBtn icon="back" label="Orqaga" onPress={() => router.back()} />
        {err ? <T color={C.red}>{err}</T> : <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} />}
      </Screen>
    );
  }
  const pct = percent(j);
  const flags = Object.values(j.stats?.flags ?? {}).reduce((a, b) => a + b, 0);
  const inLib = data.books.some((b) => b.ebook === ebookIdOf(j.id));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <RoundBtn icon="back" label="Orqaga" onPress={() => router.back()} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.gold, fontFamily: FONT_INSCR, fontSize: 22, lineHeight: 26 }} numberOfLines={3}>{j.title}</Text>
            <Text style={LX.dim}>{j.pages ? `${j.pages} bet · ` : ''}→ {LANG_NAMES[j.lang] ?? j.lang}</Text>
          </View>
        </View>

        <Animated.View entering={enter(1)}>
          <Hero>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={[LX.kicker, j.status === 'error' && { color: C.red }]}>
                {j.status === 'done' ? 'TAYYOR' : j.status === 'error' ? 'XATO' : j.status === 'paused' ? "TO'XTATILGAN" : j.status === 'queued' ? 'NAVBATDA' : 'JARAYONDA'}
              </Text>
              {j.status !== 'done' && <Text style={{ color: C.gold, fontSize: 22, fontFamily: FONT_UI.b }}>{pct}%</Text>}
            </View>
            <Steps j={j} />
            {j.status !== 'done' && <GrowBar value={pct / 100} height={6} color={j.status === 'error' ? C.red : C.gold} />}
            {j.status !== 'done' && (
              <Text style={LX.dim}>{STAGES[stageIndex(j)] ?? ''}{j.total ? ` · ${j.done ?? 0} / ${j.total}` : ''}</Text>
            )}
            {j.status !== 'done' && <HealthLine j={j} />}
            {j.status === 'done' && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Mini v={`${flags}`} l="shubhali xatboshi" c="#E59A7A" />
                <Mini v={j.stats?.unknown_per_1000 != null ? `${j.stats.unknown_per_1000}‰` : '—'} l="lug'atda yo'q so'z" />
                <Mini v={`${j.fixes ?? 0}`} l="tuzatilgan" c={C.good} />
              </View>
            )}
            {j.status === 'done' && (
              <>
                <Tap onPress={read} style={{ ...LX.cta, marginTop: 4 }} label="Ilovada o'qish">
                  {busy === 'read' ? <ActivityIndicator color={C.bg} /> : <Text style={LX.ctaText}>{inLib ? "Ilovada o'qish" : "Kutubxonaga qo'shish va o'qish"}</Text>}
                </Tap>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Tap onPress={() => run('pdf', async () => openPdf(await downloadPdf(j)))} style={LX.ghost} label="PDF">
                      {busy === 'pdf' ? <ActivityIndicator color={C.text} /> : <Text style={LX.ghostText}>PDF ochish</Text>}
                    </Tap>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Tap onPress={() => run('share', async () => sharePdf(await downloadPdf(j)))} style={{ ...LX.ghost, backgroundColor: C.card, borderColor: C.subtle2 }} label="Ulashish">
                      {busy === 'share' ? <ActivityIndicator color={C.text} /> : <Text style={LX.ghostText}>Saqlash / ulashish</Text>}
                    </Tap>
                  </View>
                </View>
                <Text style={[LX.dim, { marginTop: 4 }]}>Sarlavhalar (mavzu nomlari)</Text>
                <ModeSeg value={j.heads ?? 'tr'} options={HEAD_MODES}
                  onChange={(m) => run('heads', async () => { setJ({ ...(await setOptions(j.id, { heads: m })), glossary: j.glossary }); })} />
                <Text style={[LX.dim, { fontSize: 11 }]}>
                  Atamalar: {TERM_MODES.find(([k]) => k === (j.terms ?? 'tr'))?.[1]} — tarjima vaqtida tanlanadi. Bitta atamani asl holida qoldirish uchun pastdagi lug'atda tarjimasi o'rniga aslini yozing.
                </Text>
                {j.dirty && (
                  <Tap onPress={() => run('rebuild', async () => { setJ(await rebuildJob(j.id)); })} style={{ ...LX.ghost, backgroundColor: C.card, borderColor: C.gold }} label="Qayta yig'ish">
                    <Text style={[LX.ghostText, { color: C.gold }]}>Tuzatishlar bilan PDF'ni qayta yig'ish</Text>
                  </Tap>
                )}
              </>
            )}
            {(j.status === 'error' || j.status === 'paused' || health(j).stuck) && (
              <Tap onPress={() => run('resume', async () => { setJ(await resumeJob(j.id)); })} style={{ ...LX.cta, marginTop: 4 }} label="Davom ettirish">
                <Text style={LX.ctaText}>{health(j).stuck ? 'Qayta boshlash' : j.status === 'paused' ? 'Hozir urinib koʻrish' : 'Davom ettirish'}</Text>
              </Tap>
            )}
          </Hero>
        </Animated.View>

        {j.glossary && j.glossary.length > 0 && (
          <Animated.View entering={enter(2)}>
            <Glossary job={j.id} terms={j.glossary} />
          </Animated.View>
        )}

        {j.status === 'done' && (
          <Animated.View entering={enter(3)} style={{ gap: 2 }}>
            <Sec title="Tekshirish kerak" right={flagged ? `${flagged.length} ta` : undefined} />
            {flagged === null && <ActivityIndicator color={C.dim} />}
            {flagged?.length === 0 && <T dim size={13}>Avtomatik tekshiruv shubhali joy topmadi.</T>}
            {flagged?.slice(0, 60).map((x) => (
              <Pressable key={x.i} style={s.row} onPress={() => setEdit(x)}>
                <View style={[s.dot, x.fix ? { backgroundColor: C.good } : null]} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: C.text, fontSize: 14, fontFamily: FONT_UI.sb }}>{x.page + 1}-bet · {x.fix ? 'tuzatildi' : ERR_NAMES[x.flag ?? ''] ?? x.flag}</Text>
                  <Text style={LX.dim} numberOfLines={2}>{x.src}</Text>
                </View>
                <Icon name="edit" color={C.dim} size={16} />
              </Pressable>
            ))}
          </Animated.View>
        )}

        <Pressable style={{ alignSelf: 'center', padding: 14, marginTop: 10 }} onPress={() => Alert.alert("Tarjimani o'chirish?", "Serverdagi fayllar va tuzatishlar o'chadi.", [
          { text: 'Bekor', style: 'cancel' },
          { text: "O'chirish", style: 'destructive', onPress: () => run('del', async () => { await deleteJob(j.id); router.back(); }) },
        ])}>
          <Text style={{ color: C.red, fontSize: 13, fontFamily: FONT_UI.sb }}>Tarjimani o'chirish</Text>
        </Pressable>
      </Screen>

      {edit && (
        <FixSheet orig={edit.src} text={edit.fix ?? edit.tr ?? ''} fixed={!!edit.fix} flag={edit.flag} bottom={insets.bottom}
          onClose={() => setEdit(null)}
          onSave={async (fix) => {
            const r = await saveFix(j.id, edit.i, fix);
            setFlagged((all) => all?.map((x) => (x.i === edit.i ? { ...x, fix: fix || null } : x)) ?? null);
            setJ({ ...j, fixes: r.fixes, dirty: true });
            // o'quvchidagi nusxa ham yangilansin
            const t = await savedText(ebookIdOf(j.id));
            if (t) {
              for (const ch of t.chapters) for (const p of ch.parts) for (const b of p.blocks) {
                if (b.s === edit.i) { b.t = fix || edit.tr || b.t; b.x = fix ? 1 : undefined; }
              }
              await saveText(t);
            }
          }} />
      )}
    </View>
  );
}

/** Holat qatori: yashil — ishlayapti, sariq — kutyapti (limit, navbat), qizil — xato yoki qotib qolgan. */
function HealthLine({ j }: { j: Job }) {
  const h = health(j);
  const col = h.tone === 'ok' ? C.good : h.tone === 'wait' ? C.gold : C.red;
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 10, borderRadius: 12, backgroundColor: C.surface2 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: col, marginTop: 5 }} />
      <Text style={{ flex: 1, color: h.tone === 'ok' ? C.dim : col, fontSize: 13, lineHeight: 18, fontFamily: FONT_UI.r }}>{h.text}</Text>
    </View>
  );
}

function Mini({ v, l, c }: { v: string; l: string; c?: string }) {
  return (
    <View style={s.mini}>
      <Text style={{ color: c ?? C.text, fontSize: 18, fontFamily: FONT_UI.b }}>{v}</Text>
      <Text style={{ color: C.dim, fontSize: 11, fontFamily: FONT_UI.r }}>{l}</Text>
    </View>
  );
}

function Glossary({ job, terms: initial }: { job: string; terms: Term[] }) {
  const [terms, setTerms] = useState(initial);
  const [open, setOpen] = useState(false);
  const [ed, setEd] = useState<number | null>(null);
  const [val, setVal] = useState('');
  const shown = open ? terms : terms.slice(0, 6);
  const save = async (k: number) => {
    const next = terms.map((t, i) => (i === k ? { ...t, tr: val.trim() || t.tr } : t));
    setTerms(next); setEd(null);
    try { await saveGlossary(job, next); } catch (e) { Alert.alert('Saqlanmadi', e instanceof Error ? e.message : String(e)); }
  };
  return (
    <View style={{ gap: 2 }}>
      <Sec title="Atamalar lug'ati" right={`${terms.length} ta`} />
      <T dim size={12}>Kitob shu so'zlar bilan tarjima qilinadi. Tarjima tugamagan bo'lsa, o'zgartirishingiz qolgan qismida ishlatiladi.</T>
      {shown.map((t, k) => (
        <View key={`${t.src}-${k}`} style={s.row}>
          <Text style={{ flex: 1, color: C.dim, fontSize: 14, fontFamily: FONT_UI.r }}>{t.src}</Text>
          <Text style={{ color: C.dim }}>→</Text>
          {ed === k ? (
            <TextInput autoFocus value={val} onChangeText={setVal} onSubmitEditing={() => save(k)} onBlur={() => save(k)}
              style={[s.termInput, { flex: 1 }]} returnKeyType="done" />
          ) : (
            <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }} onPress={() => { setEd(k); setVal(t.tr); }}>
              <Text style={{ flex: 1, color: C.text, fontSize: 14, fontFamily: FONT_UI.sb }}>{t.tr}</Text>
              <Icon name="edit" color={C.dim} size={14} />
            </Pressable>
          )}
        </View>
      ))}
      {terms.length > 6 && (
        <Pressable onPress={() => setOpen(!open)} hitSlop={8} style={{ paddingVertical: 8 }}>
          <Text style={[LX.dim, { color: C.gold }]}>{open ? 'Kamroq' : `Hammasi (${terms.length}) ›`}</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  mini: { flex: 1, padding: 10, borderRadius: 14, backgroundColor: C.surface2, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.cardBorder },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E59A7A' },
  termInput: { color: C.text, fontSize: 14, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: C.gold, backgroundColor: C.codeBg },
});

