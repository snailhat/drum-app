import { describe, expect, it } from 'vitest';
import type { Settings } from '../types';
import { generateFlashcard, generateMusic } from './generateMusic';

const baseSettings: Settings = {
  bpm: 60,
  bars: 1,
  mode: 'sheet',
  drumIds: ['snare'],
  sticking: true,
  cardSeconds: 3,
};

describe('generateMusic', () => {
  it('produces a valid ABC header with the requested BPM', () => {
    const abc = generateMusic({ ...baseSettings, bpm: 72 });

    expect(abc).toContain('X:1');
    expect(abc).toContain('Q:1/4=72');
    expect(abc).toContain('K:C clef=perc');
  });

  it('emits complete bars (four groups each, no partial bars)', () => {
    const abc = generateMusic({ ...baseSettings, bars: 3 });

    // Three complete bars => three bar lines
    const bars = abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));
    expect(bars).toHaveLength(3);
  });

  it('only uses notes from the selected drum kits and includes rests as z', () => {
    const abc = generateMusic({ ...baseSettings, bars: 5, drumIds: ['kick'] });

    // Kick maps to abc note 'F'; extract just the bar lines
    const bars = abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));
    const rawNotes = bars.join(' ').replace(/[|\s]/g, '');
    const notes = rawNotes.replace(/"/g, '').replace(/_/g, '').replace(/[RL]/g, '');
    expect(notes).toMatch(/^[Fz]+$/);
    // At least one 'z' (rest) should appear somewhere
    expect(notes).toMatch(/z/);
    // Sticking annotations ("R" / "L") appear below every position
    expect(rawNotes).toMatch(/R|L/);
  });

  it('sticking starts on the right hand and alternates across every position', () => {
    const abc = generateMusic({ ...baseSettings });

    // Annotations are rendered as "_R" / "_L" (the _ inside the quotes makes
    // abcjs hang them below the stave instead of above).
    const annotations = abc.match(/"_[RL]"/g) ?? [];
    expect(annotations).toHaveLength(16); // 1 bar x 4 groups x 4 positions, rests included
    annotations.forEach((annotation, i) => {
      expect(annotation).toBe(i % 2 === 0 ? '"_R"' : '"_L"');
    });
  });

  it('keeps the four semiquavers of a group joined (no spaces inside a group)', () => {
    const abc = generateMusic({ ...baseSettings });

    const bars = abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));
    expect(bars).toHaveLength(1);
    // The bar is: | group1 group2 group3 group4 |
    const parts = bars[0].split(' ');
    expect(parts).toHaveLength(6); // '|', four groups, '|'
    parts.slice(1, -1).forEach((group) => {
      // Group like "_R"c"_L"c"_R"c"_L"z - four annotated positions, no spaces
      // between them so abcjs beams the semiquavers together.
      expect(group).not.toContain(' ');
      expect(group.match(/"_[RL]"/g)).toHaveLength(4);
    });
  });

  it('omits sticking annotations when the setting is off', () => {
    const abc = generateMusic({ ...baseSettings, sticking: false });

    expect(abc).not.toMatch(/"_[RL]"/);
    const bars = abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));
    expect(bars[0]).not.toContain('"');
  });
});

describe('generateFlashcard', () => {
  it('sticks flashcards too, starting on the right hand', () => {
    const abc = generateFlashcard({ ...baseSettings, mode: 'flashcard' });

    const annotations = abc.match(/"_[RL]"/g) ?? [];
    expect(annotations).toEqual(['"_R"', '"_L"', '"_R"', '"_L"']);
  });
});
