/**
 * chapter-notes.tsx — bob boshidagi "📋 Bob tahlili" kartasi (o'zbekcha).
 * Server kitob bilan beradi (chapter.notes): mohiyat, tushunchalar, atamalar, formulalar, tuzoqlar, savol-javob.
 * Yopiq holda — faqat mohiyat; ochilsa — hammasi. Savol-javobda javob bosilganda ochiladi (avval o'zingiz o'ylang).
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C } from '@/core/theme';
import { T } from '@/core/ui/kit';

export interface ChapterNotes {
  summary: string;
  concepts?: [string, string][];
  terms?: [string, string, string][];
  formulas?: string[];
  traps?: string[];
  qa?: [string, string][];
}

function QA({ q, a, n }: { q: string; a: string; n: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen(!open)} style={s.qa}>
      <T bold size={15}>{n}. {q}</T>
      {open
        ? <T size={15} color={C.green}>{a}</T>
        : <T dim size={13}>Avval o'zingiz javob bering, keyin ko'rish uchun bosing</T>}
    </Pressable>
  );
}

export function ChapterNotesCard({ notes }: { notes: ChapterNotes }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.card}>
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T bold style={{ flex: 1 }}>📋 Bob tahlili (o'zbekcha)</T>
        <T dim>{open ? 'Yopish ▴' : "To'liq ▾"}</T>
      </Pressable>
      <Text style={s.body}>{notes.summary}</Text>

      {open && (
        <>
          {!!notes.concepts?.length && <T bold style={s.h}>Asosiy tushunchalar</T>}
          {notes.concepts?.map(([k, v], i) => (
            <Text key={i} style={s.body}><Text style={{ fontWeight: '700' }}>{k}. </Text>{v}</Text>
          ))}

          {!!notes.terms?.length && <T bold style={s.h}>Atamalar</T>}
          {notes.terms?.map(([en, uz, note], i) => (
            <View key={i} style={s.term}>
              <Text style={[s.body, { fontWeight: '700' }]}>{en}</Text>
              <Text style={s.body}>{uz}{note ? <Text style={{ color: C.dim }}> — {note}</Text> : null}</Text>
            </View>
          ))}

          {!!notes.formulas?.length && <T bold style={s.h}>Formulalar</T>}
          {notes.formulas?.map((f, i) => <Text key={i} style={[s.body, s.formula]}>{f}</Text>)}

          {!!notes.traps?.length && <T bold style={s.h}>⚠️ Imtihon tuzoqlari</T>}
          {notes.traps?.map((t, i) => <Text key={i} style={s.body}>•  {t}</Text>)}

          {!!notes.qa?.length && <T bold style={s.h}>Savol-javob</T>}
          {notes.qa?.map(([q, a], i) => <QA key={i} q={q} a={a} n={i + 1} />)}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: 8, padding: 14, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, marginBottom: 8 },
  h: { marginTop: 10 },
  body: { color: C.text, fontSize: 15, lineHeight: 22 },
  term: { paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.cardBorder },
  formula: { fontFamily: 'Menlo', fontSize: 13, backgroundColor: C.codeBg, padding: 8, borderRadius: 8, overflow: 'hidden' },
  qa: { gap: 6, padding: 10, borderRadius: 12, backgroundColor: C.bg, borderWidth: 1, borderColor: C.cardBorder },
});
