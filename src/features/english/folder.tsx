/**
 * Ingliz tili — bosh sahifa (Bayt ul-mol uslubida):
 *   Hero: bugungi yangi so'zlar + takror · karusel: bugungi grammar, kitob (Naval), collocation ·
 *   Mashq: 4 ko'nikma · Filmlar karuseli — eng pastda.
 */

import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { dayKey } from '@/core/date';
import { C, FONT_INSCR, FONT_UI } from '@/core/theme';
import { Carousel, enter, GrowBar, Hero, Icon, LX, Sec, Tap, Tile, type IconName } from '@/core/ui/lux';
import { STEPS, UNITS, stepsDone } from '@/features/english/data/units';
import { dayPlan, statusOf, topicMinutes, weekday } from '@/features/english/drill/logic';
import { useDrill } from '@/features/english/drill/store';
import { REVIEW_MIN } from '@/features/english/vocab/srs';
import { summary, useVocab } from '@/features/english/vocab/store';
import { useProgress } from '@/store';

const CARD = 168;
const POSTER = 132;
const SKILLS: { id: string; label: string; icon: IconName }[] = [
  { id: 'grammar', label: 'Grammar', icon: 'grammar' }, { id: 'listening', label: 'Listening', icon: 'listen' },
  { id: 'writing', label: 'Writing', icon: 'write' }, { id: 'speaking', label: 'Speaking', icon: 'speak' },
];

export function EnglishFolder({ unitSteps }: { unitSteps: Record<string, string[]> }) {
  const { v, items, reload } = useVocab();
  const { data: drill, reload: reloadDrill } = useDrill();
  const { data } = useProgress();
  useFocusEffect(useCallback(() => { reload(); reloadDrill(); }, [reload, reloadDrill]));

  const w = v ? summary(v, items, 'word') : null;
  const c = v ? summary(v, items, 'colloc') : null;
  const today = dayKey();
  const topic = dayPlan(weekday(today)).b1[0];
  const tMin = topic && drill ? topicMinutes(topic, statusOf(drill.results, topic.id)) : null;
  const book = data.books.find((b) => b.ebook && !b.finished) ?? data.books.find((b) => b.ebook);

  return (
    <>
      <Animated.View entering={enter(1)}>
        <Hero>
          <Text style={LX.kicker}>BUGUN · SO'ZLAR</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={LX.big}>{w ? w.plan.doneToday : '–'}</Text>
            <Text style={{ color: C.dim, fontSize: 15, fontFamily: FONT_UI.r }}>/ {w?.plan.quota ?? 30} yangi so'z</Text>
          </View>
          <GrowBar value={w && w.plan.quota ? w.plan.doneToday / w.plan.quota : 0} height={6} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={LX.dim}>Takror: {w?.reviewed ?? 0} / {REVIEW_MIN}+</Text>
            {w && w.plan.debt > 0
              ? <Text style={[LX.dim, { color: C.red }]}>Qarz: {w.plan.debt} ta</Text>
              : <Text style={LX.dim}>O'rganilgan: {w?.learned ?? 0}</Text>}
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <View style={{ flex: 1 }}>
              <Tap onPress={() => router.push('/english/vocab/learn?kind=word')} style={LX.cta} label="Yangi so'zlar">
                <Text style={LX.ctaText}>{w && !w.plan.left ? 'Bajarildi ✓' : "Yangi so'zlar"}</Text>
              </Tap>
            </View>
            <View style={{ flex: 1 }}>
              <Tap onPress={() => router.push('/english/vocab/review?kind=word')} style={LX.ghost} label="Takror">
                <Text style={LX.ghostText}>Takror</Text>
              </Tap>
            </View>
          </View>
        </Hero>
      </Animated.View>

      <Animated.View entering={enter(2)}>
        <Carousel item={CARD}>
          <Tile onPress={() => router.push(topic ? `/english/guide/${topic.id}` : '/english/drill')} style={{ width: CARD, minHeight: 132 }} label="Bugungi grammar">
            <Text style={[LX.label, { color: C.green }]}>Bugun · Grammar</Text>
            <Text style={LX.value} numberOfLines={2}>{topic?.title ?? '6 oylik reja'}</Text>
            <Text style={LX.dim} numberOfLines={1}>{tMin ? `~${tMin} daq · ${topic?.murphy ?? ''}` : 'Bugungi ishlar ro\'yxati'}</Text>
            <View style={{ flex: 1 }} />
            <Text style={[LX.dim, { color: C.gold }]} onPress={() => router.push('/english/drill')}>Bugungi reja ›</Text>
          </Tile>
          <Tile onPress={() => router.push(book ? `/library/book/${book.id}` : '/library')} style={{ width: CARD, minHeight: 132 }} label="Kitob">
            <Text style={[LX.label, { color: '#E59A7A' }]}>Kitob · {book ? 'davom etish' : 'kutubxona'}</Text>
            <Text style={LX.value} numberOfLines={2}>{book?.title ?? 'Ilova ichida o\'qish'}</Text>
            <Text style={LX.dim}>{book ? `${Math.round(book.progress * 100)}% o'qildi` : 'Naval va boshqalar'}</Text>
            <View style={{ flex: 1 }} />
            <GrowBar value={book?.progress ?? 0} color="#E59A7A" delay={400} />
          </Tile>
          <Tile onPress={() => router.push('/english/vocab?kind=colloc')} style={{ width: CARD, minHeight: 132 }} label="Collocation">
            <Text style={[LX.label, { color: C.good }]}>Bugun · Collocation</Text>
            <Text style={LX.value}>{c ? `${c.plan.doneToday} / ${c.plan.quota}` : '–'}</Text>
            <Text style={LX.dim}>Takror: {c?.reviewed ?? 0}</Text>
            <View style={{ flex: 1 }} />
            <GrowBar value={c && c.plan.quota ? c.plan.doneToday / c.plan.quota : 0} color={C.good} delay={500} />
          </Tile>
        </Carousel>
      </Animated.View>

      <Animated.View entering={enter(3)} style={{ gap: 10 }}>
        <Sec title="Mashq" right="So'z bazasi ›" onRight={() => router.push('/english/vocab')} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {SKILLS.map((k) => (
            <View key={k.id} style={{ flex: 1 }}>
              <Tile onPress={() => router.push(`/english/practice/${k.id}`)} style={{ alignItems: 'center', paddingHorizontal: 4, paddingVertical: 12 }} label={k.label}>
                <Icon name={k.icon} color={C.text} size={22} />
                <Text style={{ color: C.text, fontSize: 12, fontFamily: FONT_UI.sb }} numberOfLines={1}>{k.label}</Text>
              </Tile>
            </View>
          ))}
        </View>
      </Animated.View>

      <Animated.View entering={enter(4)} style={{ gap: 10 }}>
        <Sec title="Filmlar" right={`${UNITS.length} ta`} />
        <Carousel item={POSTER} dots={false}>
          {UNITS.map((u) => {
            const done = stepsDone(unitSteps[u.id]);
            const [name, sub] = u.source.split(' — ');
            return (
              <Tap key={u.id} onPress={() => router.push(`/english/unit/${u.id}`)} style={{ width: POSTER, gap: 8 }} label={u.source}>
                <View style={{ height: 168, borderRadius: 16, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.cardBorder, padding: 12, justifyContent: 'flex-end', overflow: 'hidden' }}>
                  <View style={{ position: 'absolute', top: 12, left: 12 }}><Icon name="film" color={C.dim} size={18} /></View>
                  <Text style={{ color: C.text, fontFamily: FONT_INSCR, fontSize: 19, lineHeight: 22 }} numberOfLines={3}>{name}</Text>
                  <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
                    <GrowBar value={done / STEPS.length} height={3} delay={600} />
                  </View>
                </View>
                <Text style={[LX.dim, { lineHeight: 16 }]} numberOfLines={2}>{sub ? `${sub} · ` : ''}{u.level} · {done}/{STEPS.length}</Text>
              </Tap>
            );
          })}
        </Carousel>
      </Animated.View>
    </>
  );
}
