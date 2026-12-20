/* Builds voice/lines.json: every line Pip can say, for scripts/voice-gen.py to record.
   - Sentences: every string inside the game's speech calls (say, sayThen, sayParts, speak1, lead:, say:),
     read from src/game/game.js with the TypeScript parser. Template strings like `What rhymes with ${w}?`
     give their fixed parts ("What rhymes with"); the word in the middle comes from the content below.
   - Words, syllables, letter names, sounds, stories and world names from src/content.
   Run: npm run voice:lines */
import ts from 'typescript';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { SND, KEYW, DEC_SRC, STORIES, CAPSENT, ORDER } from '../src/content/data';
import { WORLDS_PLAY } from '../src/content/worlds';
import { BANK, ONE, rimeSay } from '../src/logic/phonics';
import { keyOf } from '../src/host/clips';

type Line = { key: string; text: string; ph?: string; kind: string };
const lines = new Map<string, Line>();
const add = (text: string, kind: string, ph?: string): void => {
  const t = text.replace(/\s+/g, ' ').trim(); if (!t || !/[A-Za-z0-9]/.test(t)) return;
  const key = ph ? 'snd:' + ph : keyOf(t); if (!key || lines.has(key)) return;
  lines.set(key, { key, text: t, kind, ...(ph ? { ph } : {}) });
};

// 1. sentences in the game's speech calls
const SPEECH = new Set(['say', 'sayThen', 'sayParts', 'speak1']);
const src = readFileSync('src/game/game.js', 'utf8');
const sf = ts.createSourceFile('game.js', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
function strings(n: ts.Node, out: string[]): void {
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) out.push(n.text);
  else if (ts.isTemplateExpression(n)) { out.push(n.head.text); n.templateSpans.forEach(s => { out.push(s.literal.text); strings(s.expression, out); }); }
  else if (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) return; // callbacks (highlighting) say nothing
  else ts.forEachChild(n, c => strings(c, out));
}
function visit(n: ts.Node): void {
  if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && SPEECH.has(n.expression.text)) {
    const out: string[] = []; n.arguments.forEach(a => strings(a, out)); out.forEach(t => add(t, 'phrase'));
  }
  if (ts.isPropertyAssignment(n) && ts.isIdentifier(n.name) && ['lead', 'say', 'prompt', 'after'].includes(n.name.text)) {
    const out: string[] = []; strings(n.initializer, out); out.forEach(t => add(t, 'phrase'));
  }
  ts.forEachChild(n, visit);
}
visit(sf);
// strings the game keeps in a variable before speaking them (the e2e voice test finds any new ones)
['starts with', 'ends with', 'has this sound in the middle:'].forEach(t => add(t, 'phrase'));
// a sentence made of parts ("Find" + word) can be pieced together from smaller recordings: record each word too
for (const l of [...lines.values()]) for (const w of l.key.split(' ')) add(w, 'word');

// 2. content
BANK.forEach(b => { add(b.w, 'word'); b.sy.forEach(s => add(s, 'syllable')); });
ONE.forEach(b => add(rimeSay(b), 'ending'));
DEC_SRC.split(' ').forEach(w => add(w, 'word'));
Object.values(KEYW).forEach(([w]) => add(w, 'word'));
STORIES.forEach(st => { add(st.t, 'story'); add(st.q[0], 'story');
  st.pages.forEach(([p]) => { add(p, 'story'); p.split(' ').forEach(w => { const t = w.replace(/[^A-Za-z']/g, ''); add(t.length === 1 && t !== 'I' ? t.toLowerCase() : t, 'word'); }); }); });
CAPSENT.forEach(s => add(s, 'sentence'));
WORLDS_PLAY.forEach(w => add(w.n, 'name'));
'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(c => add(c, 'letter'));
'12345'.split('').forEach(d => add(d, 'number'));
ORDER.forEach(l => add(l.toUpperCase().split('').join(' '), 'letter'));
// 3. sounds, by sound (recorded from phonemes, not spelling)
Object.keys(SND).forEach(p => add(SND[p]!, 'sound', p));

mkdirSync('voice', { recursive: true });
const list = [...lines.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.key.localeCompare(b.key));
writeFileSync('voice/lines.json', JSON.stringify(list, null, 1) + '\n');
const by: Record<string, number> = {}; list.forEach(l => { by[l.kind] = (by[l.kind] ?? 0) + 1; });
console.log(list.length, 'lines', by);
