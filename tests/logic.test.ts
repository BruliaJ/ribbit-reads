import { describe, it, expect } from 'vitest';
import { planLesson, planStory, skillsFor, MAX_STEPS } from '../src/logic/plan';
import { ADDP, SUBP, RHY, rimeOf, confusers, capWrong, decodableAt } from '../src/logic/phonics';
import { parseAsk } from '../src/logic/ask';
import { LESSONS, ORDER } from '../src/content/data';

describe('lesson plan', () => {
  it('every lesson is short and still runs the routine: sound games, letter of the day, practice', () => {
    for (let n = 0; n < LESSONS; n++) {
      const t = planLesson(n).map(s => s.t);
      expect(t.length, `lesson ${n}`).toBeLessThanOrEqual(MAX_STEPS);
      expect(t[0], `lesson ${n}`).toMatch(/^rhyme/);
      expect(t, `lesson ${n}`).toContain('meet');
      expect(t.filter(x => x === 'trace').length, `lesson ${n}`).toBe(ORDER[n]!.length === 1 ? 2 : 1);
      expect(t, `lesson ${n}`).not.toContain('page');
      expect(skillsFor(n).length).toBeGreaterThan(10);
    }
  });
  it('every sound game and every letter question comes back across the lessons', () => {
    const all = new Set(Array.from({ length: LESSONS }, (_, n) => planLesson(n).map(s => s.t)).flat());
    for (const t of ['rhymeYN', 'rhymePick', 'onset', 'syllBlend', 'blend', 'iso', 'syllCount', 'segment', 'addS', 'delS', 'subS', 'caseMatch', 'letterQuiz', 'letterName', 'capFix', 'read', 'spell', 'write']) expect(all, t).toContain(t);
  });
  it('each region ends with its own story stop', () => {
    for (let i = 0; i < 6; i++) { const s = planStory(i).map(x => x.t); expect(s[0]).toBe('cover'); expect(s.at(-1)).toBe('storyQ'); }
  });
  it('turning capitals off in settings skips only the capital tracing', () => {
    expect(planLesson(0, { caps: false }).filter(s => s.t === 'trace')).toHaveLength(1);
  });
  it('reading and spelling only appear once there are words to read', () => {
    for (let n = 0; n < LESSONS; n++) if (planLesson(n).some(s => s.t === 'read')) expect(decodableAt(n).length).toBeGreaterThanOrEqual(3);
  });
  it('the sound games always have enough words', () => {
    expect(ADDP.length).toBeGreaterThanOrEqual(5); expect(SUBP.length).toBeGreaterThanOrEqual(20); expect(RHY.length).toBeGreaterThanOrEqual(20);
    for (const [small, p, big] of ADDP) expect([p, ...small.ph]).toEqual(big.ph);
    for (const b of RHY) expect(RHY.some(x => x !== b && rimeOf(x) === rimeOf(b))).toBe(true);
  });
  it('tricky look-alike letters come first as wrong answers', () => {
    expect(confusers('b', 3).sort()).toEqual(['d', 'p', 'q']);
    expect(confusers('b', 5)).not.toContain('b');
  });
  it('wrong capitals are always different from the right sentence', () => {
    for (let i = 0; i < 50; i++) { const w = capWrong('Max and Pip ran.'); expect(w).toHaveLength(2); expect(w).not.toContain('Max and Pip ran.'); }
  });
});

describe('Ask Pip', () => {
  it.each([
    ['How do you spell dinosaur?', 'dinosaur', false], ['spell the word rainbow', 'rainbow', false], ['Can you teach me to write elephant', 'elephant', false],
    ['my name is mia', 'Mia', true], ["My sister's name is Ava Rose", 'Ava Rose', true], ['pizza', 'pizza', false], ['ice cream!', 'ice cream', false],
    ['spell 123 cat$', 'cat', false], ['', '', false],
  ])('%s', (said, word, name) => { expect(parseAsk(said)).toEqual({ word, name }); });
  it('keeps requests short', () => { expect(parseAsk('spell supercalifragilisticexpialidocious').word.length).toBeLessThanOrEqual(16); });
});

describe('how letter names are spoken', () => {
  it('never as "ay" (voices read it as "I") or a lone small letter (read as a word)', async () => {
    const { letterName } = await import('../src/logic/phonics');
    const { SND } = await import('../src/content/data');
    for (const c of 'abcdefghijklmnopqrstuvwxyz') { const s = letterName(c); expect(s).toBe(c.toUpperCase()); expect(s).not.toMatch(/ay/i); }
    expect(letterName('sh')).toBe('S H');
    for (const v of ['A', 'E', 'I', 'O', 'U']) expect(SND[v]).toBe(v + '.');
  });
  it('the game code never spells a letter name as "ay"', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('src/game/game.js', 'utf8')).not.toMatch(/"ay"/);
  });
});

describe('word endings said alone', () => {
  it('are never read as a number or as letters (six said "nine")', async () => {
    const { ONE, pics, rimeSay } = await import('../src/logic/phonics');
    for (const b of pics(ONE)) {
      const r = rimeSay(b);
      expect(r, b.w).not.toMatch(/^(?=.)m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/i); // a real Roman numeral: ix, iv, xi, mix …
      expect(['us', 'id', 'ox', 'ed', 'eb'], b.w).not.toContain(r); // read as letters or a name
    }
  });
});
