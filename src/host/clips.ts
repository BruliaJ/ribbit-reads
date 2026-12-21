/* Pip's recorded voice (Heart, made once with a free open-source voice model; scripts/voice-*.{mjs,py}).
   Clips ship inside the website and the apps (public/voice/), so the voice is the same on every device, works
   offline, and nothing is sent anywhere. A line is played whole when it was recorded whole; otherwise it is pieced
   together from recorded phrases and words. Anything never recorded (a name a child types) is left to the device
   voice. Sounds (sss, buh …) are recorded separately and found by sound, not by spelling. */
import { SND } from '../content/data';

export interface ClipIndex { voice: string; clips: Record<string, string> }
let index: Record<string, string> | null = null;
let base = 'voice/';
const audio: HTMLAudioElement | null = typeof Audio !== 'undefined' ? new Audio() : null;

/** sound spelling ("sss") → its clip key ("snd:s") */
const SOUND_KEY: Record<string, string> = Object.fromEntries(Object.entries(SND).map(([p, s]) => [s, 'snd:' + p]));

/** A line's lookup key: punctuation dropped, lower case, except a lone capital letter (a letter's name: "A", "I"). */
export function keyOf(text: string): string {
  if (SOUND_KEY[text.trim()]) return SOUND_KEY[text.trim()]!;
  return text.replace(/[“”"!?.,:;…]/g, ' ').split(/\s+/).filter(Boolean)
    .map(t => (/^[A-Z]$/.test(t) ? t : t.toLowerCase())).join(' ');
}
/** Split a line into the fewest recorded pieces (longest recorded phrase first). null if any word was never recorded. */
export function piecesOf(text: string, has: (k: string) => boolean): string[] | null {
  const whole = keyOf(text); if (has(whole)) return [whole];
  if (whole.startsWith('snd:')) return null;
  const t = whole.split(' '); const out: string[] = []; let i = 0;
  while (i < t.length) {
    let j = t.length;
    for (; j > i; j--) { const k = t.slice(i, j).join(' '); if (has(k)) { out.push(k); break; } }
    if (j === i) return null; i = j;
  }
  return out;
}
export async function loadClips(path = 'voice/index.json'): Promise<void> {
  try {
    const r = await fetch(path); if (!r.ok) return;
    const j = (await r.json()) as ClipIndex; index = j.clips; base = path.replace(/index\.json$/, '');
  } catch { /* no clips: the device voice is used */ }
}
export const hasClips = (): boolean => !!index;
const has = (k: string): boolean => !!index && k in index;
/** what a line would play as, for tests: the pieces, or null when the device voice would speak it */
export const plan = (text: string): string[] | null => (index ? piecesOf(text, has) : null);

let token = 0;
let finishCurrent: (() => void) | null = null;
export function stopClip(): void { token++; try { audio?.pause(); } catch { /* none */ } finishCurrent?.(); }
/** Play a line from recordings. Resolves true when played, false when it has no recording (use the device voice). */
export async function playClip(text: string, rate: number): Promise<boolean> {
  if (!index || !audio) return false;
  const parts = piecesOf(text, has); if (!parts) return false;
  const me = ++token;
  for (const k of parts) {
    if (me !== token) return true;
    await new Promise<void>(res => {
      let done = false; const fin = (): void => { if (!done) { done = true; finishCurrent = null; res(); } };
      finishCurrent = fin; audio.onended = fin; audio.onerror = fin;
      audio.src = base + index![k];
      audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
      try { (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true; } catch { /* none */ }
      audio.play().catch(fin);
      setTimeout(fin, 6000);
    });
  }
  return true;
}
