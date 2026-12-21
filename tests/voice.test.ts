import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { keyOf, piecesOf } from '../src/host/clips';

const index = JSON.parse(readFileSync('public/voice/index.json', 'utf8')) as { voice: string; clips: Record<string, string> };
const has = (k: string) => k in index.clips;

describe("Pip's recorded voice", () => {
  it('a letter name keeps its capital; words and punctuation do not matter', () => {
    expect(keyOf('Find capital A.')).toBe('find capital A');
    expect(keyOf('What rhymes with cap?')).toBe('what rhymes with cap');
    expect(keyOf('sss')).toBe('snd:s');
  });
  it('every clip listed exists, and every recorded line is in the list', () => {
    const lines = JSON.parse(readFileSync('voice/lines.json', 'utf8')) as { key: string }[];
    for (const l of lines) expect(index.clips[l.key], l.key).toBeDefined();
    for (const f of Object.values(index.clips)) expect(existsSync('public/voice/' + f), f).toBe(true);
  });
  it('sentences with a word in the middle are pieced together from recordings', () => {
    expect(piecesOf('What rhymes with cap?', has)).not.toBeNull();
    expect(piecesOf('Say snail.', has)).not.toBeNull();
    expect(piecesOf('Find capital A.', has)).not.toBeNull();
    expect(piecesOf('Pip got a red cap.', has)).toEqual(['pip got a red cap']);
  });
  it('every sound has its own recording (made from the sound, not a spelling)', () => {
    for (const s of ['snd:s', 'snd:a', 'snd:o', 'snd:b', 'snd:sh', 'snd:A']) expect(has(s), s).toBe(true);
  });
  it('a name a child types is left to the device voice', () => { expect(piecesOf('Zarnaby', has)).toBeNull(); });
});
