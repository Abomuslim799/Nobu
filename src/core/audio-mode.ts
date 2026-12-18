/**
 * audio-mode.ts — ilova bo'ylab bitta audio sozlamasi. Har joy o'zicha setAudioModeAsync chaqirsa,
 *   "fonda ijro" o'chib qolardi (Qur'on qulflangan ekranda to'xtardi). Endi hamma shu yerdan chaqiradi.
 */
import { setAudioModeAsync } from 'expo-audio';

export function audioMode(opts: { recording?: boolean } = {}) {
  return setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
    allowsRecording: !!opts.recording,
  }).catch(() => {});
}
