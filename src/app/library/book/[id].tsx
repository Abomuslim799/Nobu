/**
 * library/book/[id].tsx — bitta kitob: o'qish taymeri, "nimani tushundim", shu kitob tahlillari,
 * umumiy xulosa va iqtiboslar. id = "new" — yangi kitob qo'shish.
 *
 * Taymer qanday ishlaydi: boshlanganda vaqt belgisi (start) saqlanadi. Siz Mutolaa'ga
 * o'tib ketasiz, Nobu orqa fonda "uxlaydi" — qaytganingizda o'tgan vaqt start'dan hisoblanadi.
 */

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, PAD } from '@/core/theme';
import { READ_MIN, useProgress, type Book } from '@/store';
import { clock, openMutolaa } from '@/features/library/reading';
import { Bar, Button, Card, T } from '@/core/ui/kit';
import { QuoteCard } from '@/features/library/quote-card';
import {
  getState, loadText, partKey, posLabel, readMinutes, savedText, saveState, type EState, type EText,
} from '@/features/library/ebook';

export default function BookScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useProgress();
  const book = data.books.find((b) => b.id === id);
  const [editing, setEditing] = useState(id === 'new');

  return (
    <View style={[s.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={s.top}>
        <Pressable onPress={() => router.back()} hitSlop={12}><T size={22}>✕</T></Pressable>
        <T bold style={{ flex: 1 }}>{book ? book.title : 'Yangi kitob'}</T>
        {book && !editing && <Pressable onPress={() => setEditing(true)} hitSlop={10}><T color={C.green}>Tahrirlash</T></Pressable>}
      </View>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {editing || !book
          ? <BookForm book={book} onDone={(newId) => (book ? setEditing(false) : router.replace(`/library/book/${newId}`))} />
          : <BookView book={book} />}
      </ScrollView>
    </View>
  );
}

function BookView({ book }: { book: Book }) {
  const { data, startReading, saveBook, removeSession } = useProgress();
  const sessions = data.sessions.filter((x) => x.bookId === book.id);
  const quotes = data.quotes.filter((q) => q.bookId === book.id);
  const total = sessions.reduce((a, x) => a + x.minutes, 0);
  const readingThis = data.activeRead?.bookId === book.id;
  const readingOther = data.activeRead && !readingThis;
  const [summary, setSummary] = useState(book.summary ?? '');
  const [manual, setManual] = useState(false);

  // Tezlik va taxminiy tugash (sahifalar soni ma'lum bo'lsa).
  const pagesRead = book.pages ? Math.round(book.progress * book.pages) : 0;
  const perHour = book.pages && total >= 10 ? Math.round((pagesRead / total) * 60) : 0;
  const daysLeft = perHour && data.settings.readGoal
    ? Math.ceil(((book.pages! - pagesRead) / perHour) * 60 / data.settings.readGoal) : 0;

  const start = () => {
    startReading(book.id);
    openMutolaa();
  };

  return (
    <>
      <Card>
        <T dim>{book.author} · {book.lang.toUpperCase()}{book.pages ? ` · ${book.pages} bet` : ''}</T>
        <Bar value={book.progress} />
        <T dim size={13}>
          {Math.round(book.progress * 100)}% · jami {total} daqiqa
          {perHour ? ` · ~${perHour} bet/soat` : ''}{daysLeft > 0 && !book.finished ? ` · tugashiga ~${daysLeft} kun` : ''}
        </T>
      </Card>

      {readingThis ? (
        <>
          <FinishForm book={book} />
          {book.ebook && <EbookPanel book={book} />}
        </>
      ) : manual ? (
        <FinishForm book={book} manual onCancel={() => setManual(false)} />
      ) : book.ebook ? (
        <EbookPanel book={book} />
      ) : (
        <>
          <Button label="▶ O'qishni boshlash (Mutolaa)" disabled={!!readingOther} onPress={start} />
          {readingOther && <T dim size={13}>Boshqa kitob o'qilmoqda — avval uni tugating.</T>}
          <Button kind="ghost" label="✎ Vaqtni qo'lda kiritish" onPress={() => setManual(true)} />
        </>
      )}

      <Card style={{ gap: 8 }}>
        <T bold>Umumiy xulosa</T>
        <T dim size={13}>Tahlillaringizni o'qib, kitob haqidagi asosiy fikrni yozing. (Keyinroq AI ham yordam beradi.)</T>
        <TextInput style={[s.input, { minHeight: 90 }]} multiline placeholder="Bu kitob menga nimani o'rgatdi..."
          placeholderTextColor={C.dim} value={summary} onChangeText={setSummary}
          onEndEditing={() => summary !== (book.summary ?? '') && saveBook({ ...book, summary })} />
      </Card>

      <T bold size={17}>Tahlillar ({sessions.length})</T>
      {sessions.length === 0 && <T dim>Hali tahlil yo'q.</T>}
      {sessions.map((x) => (
        <Card key={x.id} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T dim size={13}>{x.day} · {x.minutes} daq{x.upto ? ` · ${x.upto} gacha` : ''}</T>
            <Pressable hitSlop={10} onPress={() => Alert.alert("O'chirish", 'Bu tahlil o\'chirilsinmi?', [
              { text: 'Bekor', style: 'cancel' },
              { text: "O'chirish", style: 'destructive', onPress: () => removeSession(x.id) },
            ])}><T dim>🗑</T></Pressable>
          </View>
          <T>{x.note || <T dim>(tahlil yozilmagan — hisoblanmadi)</T>}</T>
          {x.minutes < READ_MIN && <T dim size={12}>{READ_MIN} daqiqadan kam — kunlik maqsadga qo'shilmadi</T>}
        </Card>
      ))}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T bold size={17}>Iqtiboslar ({quotes.length})</T>
        <Pressable onPress={() => router.push(`/library/quote/new?book=${book.id}`)} hitSlop={10}><T color={C.green}>＋ Qo'shish</T></Pressable>
      </View>
      {quotes.map((q) => <QuoteCard key={q.id} q={q} />)}
    </>
  );
}

/** O'qishni tugatish: vaqt (avtomatik yoki qo'lda), tahlil, qayergacha o'qildi. */
function FinishForm({ book, manual, onCancel }: { book: Book; manual?: boolean; onCancel?: () => void }) {
  const { data, finishReading, cancelReading } = useProgress();
  const start = manual ? Date.now() : data.activeRead!.start;
  const [now, setNow] = useState(Date.now());
  const [minutes, setMinutes] = useState('');
  const [note, setNote] = useState('');
  const [upto, setUpto] = useState('');

  useEffect(() => {
    if (manual) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [manual]);

  const ebookSecs = !manual && book.ebook ? data.activeRead?.secs : undefined;
  const elapsed = ebookSecs ?? Math.max(0, (now - start) / 1000);
  // Ilova ichidagi kitob: qayergacha o'qilgani va shu sessiyada yozilgan fikrlar o'zi to'ladi.
  const [eb, setEb] = useState<{ label: string; notes: string } | null>(null);
  useEffect(() => {
    if (!book.ebook) return;
    Promise.all([loadText(book.ebook), getState(book.id)]).then(([t, st]) => {
      const fresh = Object.entries(st.done).filter(([, at]) => at >= start).map(([k]) => k);
      const notes = fresh.map((k) => st.notes[k]).filter(Boolean).join('\n');
      setEb({ label: posLabel(t, st.pos), notes });
      if (notes) setNote((n) => n || notes);
    }).catch(() => {});
  }, [book.ebook, book.id, start]);
  const mins = Number(minutes) || (manual ? 0 : Math.round(elapsed / 60));
  const counts = mins >= READ_MIN && note.trim().length > 0;

  // "120" → sahifa (kitobda sahifalar soni bo'lsa), "45%" yoki "45" → foiz.
  const parseProgress = (): { progress?: number; label?: string } => {
    if (book.ebook) return { progress: book.progress, label: eb?.label };
    const v = upto.trim();
    if (!v) return {};
    const n = parseFloat(v);
    if (Number.isNaN(n)) return { label: v };
    if (v.endsWith('%') || !book.pages) return { progress: Math.min(1, n / 100), label: `${n}%` };
    return { progress: Math.min(1, n / book.pages), label: `${n}-bet` };
  };

  const save = () => {
    if (mins <= 0) return Alert.alert('Vaqt', 'Necha daqiqa o\'qiganingizni kiriting.');
    const p = parseProgress();
    const go = () => {
      finishReading({ bookId: book.id, start: manual ? Date.now() - mins * 60_000 : start,
        minutes: mins, note: note.trim(), upto: p.label, progress: p.progress });
      onCancel?.();
    };
    if (!counts) {
      Alert.alert('Hisoblanmaydi', `Kunlik maqsadga faqat ${READ_MIN}+ daqiqa va tahlil yozilgan sessiya qo'shiladi. Baribir saqlansinmi?`, [
        { text: 'Tahlil yozaman', style: 'cancel' }, { text: 'Saqlash', onPress: go },
      ]);
    } else go();
  };

  return (
    <Card style={{ gap: 10, borderColor: C.green }}>
      {!manual && (
        <>
          <Text style={s.timer}>{clock(elapsed)}</Text>
          {book.ebook && <T dim size={12} style={{ textAlign: 'center' }}>faqat faol o'qish vaqti · {eb?.label ?? ''}</T>}
          {book.ebook
            ? <Button kind="ghost" label="📖 O'qishga qaytish" onPress={() => router.push(`/library/read/${book.id}`)} />
            : <Button kind="ghost" label="📖 Mutolaa'ga qaytish" onPress={openMutolaa} />}
        </>
      )}
      <T bold>Nimani tushundim?</T>
      <TextInput style={[s.input, { minHeight: 110 }]} multiline placeholderTextColor={C.dim}
        placeholder="Asosiy g'oya, qahramon nima qildi, menga nima foydali..." value={note} onChangeText={setNote} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput style={[s.input, { flex: 1 }]} keyboardType="numeric" placeholderTextColor={C.dim}
          placeholder={manual ? 'daqiqa' : `${Math.round(elapsed / 60)} daqiqa`} value={minutes} onChangeText={setMinutes} />
        {!book.ebook && <TextInput style={[s.input, { flex: 1 }]} placeholderTextColor={C.dim}
          placeholder={book.pages ? 'qaysi betgacha' : 'necha % gacha'} value={upto} onChangeText={setUpto} />}
      </View>
      <T dim size={12}>{counts ? '✓ Kunlik maqsadga qo\'shiladi' : `${READ_MIN}+ daqiqa va tahlil kerak`}</T>
      <Button label="Saqlash" onPress={save} />
      <Button kind="ghost" label="Bekor qilish" onPress={() => (manual ? onCancel?.() : Alert.alert(
        'Bekor qilish', 'Bu sessiya vaqti saqlanmaydi.', [
          { text: 'Yo\'q', style: 'cancel' }, { text: 'Bekor qilish', style: 'destructive', onPress: cancelReading }]))} />
    </Card>
  );
}

/** Ilova ichidagi kitob: davom ettirish, mundarija (qismlar bilan) va belgilar. */
function EbookPanel({ book }: { book: Book }) {
  const { data } = useProgress();
  const [text, setText] = useState<EText | null>(null);
  const [st, setSt] = useState<EState | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const readingOther = !!data.activeRead && data.activeRead.bookId !== book.id;

  useFocusEffect(useCallback(() => {
    let live = true;
    Promise.all([savedText(book.ebook!), getState(book.id)])
      .then(([t, s2]) => { if (live) { setText(t?.server ? t : null); setSt(s2); setErr(''); } })
      .catch((e) => live && setErr(e instanceof Error ? e.message : String(e)));
    return () => { live = false; };
  }, [book.ebook, book.id]));

  const read = (c?: number, p?: number, y?: number) => router.push({
    pathname: '/library/read/[id]', params: { id: book.id, ...(c !== undefined ? { c, p: p ?? 0, y: y ?? 0 } : {}) },
  });

  if (err) return (
    <Card style={{ gap: 8 }}>
      <T color={C.red}>{err}</T>
      <Button kind="ghost" label="Qayta urinish" onPress={() => { setErr(''); savedText(book.ebook!).then(setText).catch((e) => setErr(String(e?.message ?? e))); }} />
    </Card>
  );
  // Boshqa kitob taymeri ishlayotgan bo'lsa ham o'qish ochiladi; faqat vaqt hisoblanmaydi — qaysi kitob ekanini ko'rsatamiz.
  const other = readingOther ? data.books.find((b) => b.id === data.activeRead?.bookId) : undefined;
  const otherNote = other && (
    <Pressable onPress={() => router.push(`/library/book/${other.id}`)}>
      <T size={13} color={C.gold}>⏱ «{other.title}» taymeri ishlayapti — bu kitob vaqti hisoblanmaydi. Uni yakunlash uchun bosing.</T>
    </Pressable>
  );
  if (!text || !st) return <>{otherNote}<Button label="📖 O'qishni boshlash" onPress={() => read()} /></>;

  const totalParts = text.chapters.reduce((a, c) => a + c.parts.length, 0);
  const doneParts = Object.keys(st.done).length;
  const leftWords = text.chapters.reduce((a, c, ci) => a + c.parts.reduce((b, x, pi) => b + (st.done[partKey(ci, pi)] ? 0 : x.words), 0), 0);
  const removeMark = (at: number) => {
    const next = { ...st, marks: st.marks.filter((m) => m.at !== at) };
    setSt(next); saveState(book.id, next);
  };

  return (
    <>
      <Button label={doneParts ? `▶ Davom ettirish · ${posLabel(text, st.pos)}` : "▶ O'qishni boshlash"} onPress={() => read()} />
      {otherNote}
      <T dim size={13}>{doneParts}/{totalParts} qism o'qildi · qolgani ~{readMinutes(leftWords)} daqiqa</T>

      {st.marks.length > 0 && (
        <Card style={{ gap: 6 }}>
          <T bold>🔖 Belgilar ({st.marks.length})</T>
          {st.marks.map((m) => (
            <View key={m.at} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pressable style={{ flex: 1 }} onPress={() => read(m.c, m.p, m.y)}>
                <T size={14} lines={2}>{m.label}</T>
                <T dim size={12}>{text.chapters[m.c]?.title} · {m.p + 1}-qism</T>
              </Pressable>
              <Pressable hitSlop={10} onPress={() => removeMark(m.at)}><T dim>✕</T></Pressable>
            </View>
          ))}
        </Card>
      )}

      <T bold size={17}>Mundarija</T>
      {text.chapters.map((c, ci) => {
        const done = c.parts.filter((_, pi) => st.done[partKey(ci, pi)]).length;
        const here = st.pos.c === ci;
        return (
          <Card key={c.id} style={{ gap: 6, ...(here ? { borderColor: C.green } : {}) }}>
            <Pressable onPress={() => setOpen(open === ci ? null : ci)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <T dim size={13} style={{ width: 24 }}>{ci + 1}</T>
              <View style={{ flex: 1 }}>
                <T bold={here}>{done === c.parts.length ? '✅ ' : ''}{c.title}</T>
                <T dim size={12}>{done}/{c.parts.length} qism · ~{readMinutes(c.parts.reduce((a, x) => a + x.words, 0))} daq</T>
              </View>
              <T dim>{open === ci ? '▾' : '▸'}</T>
            </Pressable>
            {open === ci && c.parts.map((x, pi) => (
              <Pressable key={pi} onPress={() => read(ci, pi, 0)} style={{ flexDirection: 'row', gap: 10, paddingLeft: 34, paddingVertical: 4 }}>
                <T size={14} color={st.done[partKey(ci, pi)] ? C.green : C.text}>{st.done[partKey(ci, pi)] ? '✓' : '○'}</T>
                <View style={{ flex: 1 }}>
                  <T size={14} lines={1}>{x.blocks.find((b) => b.k === 'h')?.t ?? x.blocks[0]?.t.slice(0, 60)}</T>
                  {!!st.notes[partKey(ci, pi)] && <T dim size={12} lines={2}>✎ {st.notes[partKey(ci, pi)]}</T>}
                </View>
                <T dim size={12}>{readMinutes(x.words)} daq</T>
              </Pressable>
            ))}
          </Card>
        );
      })}
    </>
  );
}

function BookForm({ book, onDone }: { book?: Book; onDone: (id: string) => void }) {
  const { saveBook, removeBook } = useProgress();
  const [title, setTitle] = useState(book?.title ?? '');
  const [author, setAuthor] = useState(book?.author ?? '');
  const [pages, setPages] = useState(book?.pages ? String(book.pages) : '');
  const [lang, setLang] = useState<Book['lang']>(book?.lang ?? 'uz');

  const save = () => {
    if (!title.trim()) return Alert.alert('Kitob nomi', 'Nomini kiriting.');
    const id = saveBook({ ...book, title: title.trim(), author: author.trim() || "Noma'lum",
      pages: Number(pages) || undefined, lang });
    onDone(id);
  };

  return (
    <Card style={{ gap: 10 }}>
      <TextInput style={s.input} placeholder="Kitob nomi" placeholderTextColor={C.dim} value={title} onChangeText={setTitle} />
      <TextInput style={s.input} placeholder="Muallif" placeholderTextColor={C.dim} value={author} onChangeText={setAuthor} />
      <TextInput style={s.input} placeholder="Jami betlar (ixtiyoriy — bo'lmasa % da)" placeholderTextColor={C.dim}
        keyboardType="numeric" value={pages} onChangeText={setPages} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['uz', 'en', 'ru'] as const).map((l) => (
          <Pressable key={l} onPress={() => setLang(l)} style={[s.lang, lang === l && { backgroundColor: C.green }]}>
            <Text style={{ color: lang === l ? C.bg : C.text, fontWeight: '700' }}>{l.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>
      <Button label="Saqlash" onPress={save} />
      {book && (
        <Button kind="ghost" label="Kitobni o'chirish" onPress={() => Alert.alert(
          "O'chirish", 'Kitob va uning barcha tahlillari o\'chiriladi.', [
            { text: 'Bekor', style: 'cancel' },
            { text: "O'chirish", style: 'destructive', onPress: () => { removeBook(book.id); router.back(); } },
          ])} />
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: PAD, paddingVertical: 8 },
  body: { padding: PAD, gap: 12, paddingBottom: 60 },
  input: { color: C.text, fontSize: 16, padding: 12, borderRadius: 12, backgroundColor: C.codeBg,
    borderWidth: 1, borderColor: C.cardBorder, textAlignVertical: 'top' },
  timer: { color: C.green, fontSize: 48, fontWeight: '800', textAlign: 'center', fontVariant: ['tabular-nums'] },
  lang: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: C.card },
});
