/* The daily routine, in the Heggerty order: sound games first (rhyme → blend → find / break apart / change a sound),
   then phonics (letter of the day, little and big; letter sounds and names; read; spell or write).
   Each slot grows harder over 30 lessons. */
import { ORDER, STORIES, type Story } from '../content/data';
import { decodableAt } from './phonics';

export type Step =
  | { t: 'rhymeYN' | 'rhymePick' | 'onset' | 'syllBlend' | 'syllCount' | 'addS' | 'delS' | 'subS' | 'letterQuiz' | 'letterName' | 'read' | 'spell' | 'write' | 'capFix' }
  | { t: 'blend' | 'segment'; max: number }
  | { t: 'iso'; pos: 'first' | 'last' | 'middle' }
  | { t: 'meet'; L: string }
  | { t: 'trace'; text: string; label: string; quick?: boolean }
  | { t: 'caseMatch'; L?: string; dir?: 'up' | 'down' }
  | { t: 'cover' | 'storyQ'; s: Story }
  | { t: 'page'; p: [string, string]; s: Story }
  | { t: 'cmeet' | 'cbuild' | 'cread'; w: string };

/** A lesson is short on purpose (about 9 steps, ~5 minutes; Julia, Dec 19, 2026): 3 quick sound games, the letter
    of the day (meet it, write it little and big), then one letter question, one word to read, and one to spell or
    write. Sound games and practice rotate from day to day so every skill keeps coming back. Stories are their own
    stop on the map (planStory), never part of a lesson. */
export const MAX_STEPS = 10;
export function planLesson(n: number, opts: { caps: boolean } = { caps: true }): Step[] {
  const L = ORDER[n] ?? 's'; const steps: Step[] = [];
  // 1-3: sound games (heard, not read): rhyme, blend, then one of find a sound / break apart / change a sound
  steps.push({ t: n < 6 ? 'rhymeYN' : 'rhymePick' });
  if (n < 4) steps.push({ t: 'onset' }); else if (n < 8) steps.push({ t: n % 2 ? 'syllBlend' : 'onset' }); else steps.push({ t: 'blend', max: n < 16 ? 3 : 4 });
  const iso: Step = { t: 'iso', pos: n < 8 ? 'first' : n < 15 ? 'last' : 'middle' };
  const seg: Step = n < 6 ? { t: 'syllCount' } : { t: 'segment', max: n < 14 ? 3 : 4 };
  const change: Step | null = n >= 10 ? { t: n < 16 ? 'addS' : n < 22 ? 'delS' : 'subS' } : null;
  const third = change ? [iso, seg, change] : [iso, seg];
  steps.push(third[n % third.length]!);
  // 4-6: letter of the day
  steps.push({ t: 'meet', L });
  steps.push({ t: 'trace', text: L, label: L.length > 1 ? 'Two letters, one sound' : 'Little letter' });
  if (L.length === 1 && opts.caps) steps.push({ t: 'trace', text: L === 'q' ? 'Qu' : L.toUpperCase(), label: 'Capital letter', quick: true });
  // 7: one letter question (big and little partners on the first day of a letter, then rotating)
  if (n === 0 || (L.length === 1 && n % 3 === 0)) steps.push({ t: 'caseMatch' });
  else if (n >= 8 && n % 3 === 2) steps.push({ t: 'capFix' });
  else steps.push({ t: n % 3 === 1 ? 'letterQuiz' : 'letterName' });
  // 8-9: read a word, then spell or write one
  if (decodableAt(n).length >= 3) {
    steps.push({ t: 'read' });
    if (n >= 2) steps.push({ t: n >= 3 && n % 2 === 1 ? 'write' : 'spell' });
  }
  return steps;
}
/** The story stop after each region of 5 lessons (index 0-5). */
export function planStory(i: number): Step[] {
  const st = STORIES[i]; if (!st) return [];
  return [{ t: 'cover', s: st }, ...st.pages.map((p): Step => ({ t: 'page', p, s: st })), { t: 'storyQ', s: st }];
}
const LABEL: Record<string, string> = { rhymeYN: 'rhyme yes/no', rhymePick: 'find a rhyme', onset: 'blend start + end', syllBlend: 'blend word parts', blend: 'blend sounds', iso: 'find a sound', syllCount: 'clap parts', segment: 'count sounds', addS: 'add a sound', delS: 'take away a sound', subS: 'swap a sound', meet: 'letter of the day', trace: 'tracing little and capital', caseMatch: 'big and little partners', letterQuiz: 'letter sounds', letterName: 'letter names', read: 'read a word', spell: 'spell a word', write: 'write a word', capFix: 'capitals in sentences', cover: 'story' };
export const skillsFor = (n: number): string => [...new Set(planLesson(n).map(s => LABEL[s.t]).filter(Boolean))].join(', ');
