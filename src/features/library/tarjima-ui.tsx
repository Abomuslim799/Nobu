/** tarjima-ui.tsx — PDF tarjimon ekranlari uchun umumiy bo'laklar. */

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C, FONT_UI } from '@/core/theme';
import { Icon } from '@/core/ui/lux';
import { stageIndex, STAGES, type Job, type Mode } from '@/features/library/translate';

export const BLUE = '#7DB8C9';

/** Bosqichlar: O'qish → Atamalar → Tarjima → Imlo → PDF */
export function Steps({ j }: { j: Job }) {
  const cur = stageIndex(j);
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={s.stepLine} />
      {STAGES.map((l, i) => {
        const st = i < cur ? 'ok' : i === cur ? 'now' : 'wait';
        return (
          <View key={l} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            <View style={[s.stepDot, { backgroundColor: st === 'ok' ? C.good : st === 'now' ? C.gold : C.subtle2 }]}>
              {st === 'ok' ? <Icon name="check" color={C.bg} size={12} /> : null}
            </View>
            <Text style={{ fontSize: 11, color: st === 'wait' ? C.dim : C.text, fontFamily: FONT_UI.r }}>{l}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Uch tanlovli almashtirgich (Tarjima / Asli / Ikkalasi). */
export function Seg({ value, options, onChange }: { value: Mode; options: [Mode, string][]; onChange: (m: Mode) => void }) {
  return (
    <View style={s.seg}>
      {options.map(([k, l]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[s.segBtn, value === k && s.segOn]}>
          <Text style={{ color: value === k ? C.text : C.dim, fontSize: 13, fontFamily: value === k ? FONT_UI.sb : FONT_UI.r }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', gap: 4, padding: 3, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  segBtn: { flex: 1, height: 34, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.surface2 },
  stepLine: { position: 'absolute', left: '10%', right: '10%', top: 9, height: 2, backgroundColor: C.subtle2 },
  stepDot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
