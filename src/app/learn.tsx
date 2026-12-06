/**
 * O'rganish — papkalar: 💻 IT, 🇬🇧 Ingliz tili, 🔬 Science. Faqat bittasi faol bo'lsa (qolganlari arxivda) —
 * ortiqcha qadam bo'lmasin: shu papka darhol ochiladi (hozir — Ingliz tili).
 */

import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SUBJECTS, subjectProgress } from '@/features/subjects';
import { useProgress } from '@/store';
import { Bar, Card, Screen, T, Title } from '@/core/ui/kit';
import { Head, RoundBtn } from '@/core/ui/lux';
import { EnglishFolder } from '@/features/english/folder';

export default function Learn() {
  const { data } = useProgress();
  if (SUBJECTS.length === 1 && SUBJECTS[0].id === 'en') {
    return (
      <Screen>
        <Head title="O'rganish" sub="Ingliz tili · B2 → C1"
          right={<RoundBtn icon="stats" label="Statistika va AI tahlil" onPress={() => router.push('/english/practice/report')} />} />
        <EnglishFolder unitSteps={data.unitSteps} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Title sub="Papkani tanlang">O'rganish</Title>
      {SUBJECTS.map((sub) => {
        const p = subjectProgress(sub.id, data);
        return (
          <Pressable key={sub.id} disabled={sub.soon} onPress={() => router.push(`/subject/${sub.id}`)}
            style={({ pressed }) => ({ opacity: sub.soon ? 0.5 : pressed ? 0.7 : 1 })}>
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={[s.sticker, { backgroundColor: sub.color + '33' }]}>
                  <Text style={{ fontSize: 34 }}>{sub.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <T size={22} bold>{sub.title}</T>
                  <T dim size={14}>{sub.about}</T>
                </View>
                {!sub.soon && <T size={22} dim>›</T>}
              </View>
              {sub.soon ? <T dim size={13}>Tez kunda</T> : (
                <>
                  <Bar value={p.total ? p.done / p.total : 0} color={sub.color} />
                  <T dim size={13}>{p.done}/{p.total} bajarildi</T>
                </>
              )}
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const s = StyleSheet.create({
  sticker: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
