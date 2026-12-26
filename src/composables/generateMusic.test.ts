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
  countIn: true,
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

    // One leading count-in measure plus three complete music bars => four bar lines
    const bars = abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));
    expect(bars).toHaveLength(4);
    expect(bars.slice(1)).toHaveLength(3);
  });

  it('only uses notes from the selected drum kits and includes rests as z', () => {
    const abc = generateMusic({ ...baseSettings, bars: 5, drumIds: ['kick'] });

    // Kick maps to abc note 'F'; extract just the bar lines (skip the count-in measure)
    const bars = abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));
    const rawNotes = bars.slice(1).join(' ').replace(/[|\s]/g, '');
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
    // 4 count-in beats + 1 bar x 4 groups x 4 positions, rests included
    expect(annotations).toHaveLength(20);
    annotations.forEach((annotation, i) => {
      expect(annotation).toBe(i % 2 === 0 ? '"_R"' : '"_L"');
    });
  });

  it('keeps the four semiquavers of a group joined (no spaces inside a group)', () => {
    const abc = generateMusic({ ...baseSettings });

    const bars = abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));
    expect(bars).toHaveLength(2); // count-in measure + one music bar
    // The music bar is: | group1 group2 group3 group4 |
    const parts = bars[1].split(' ');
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

  it('leads with a count-in measure of rests before the music bars', () => {
    const abc = generateMusic({ ...baseSettings, bars: 2 });
    const lines = abc.split('\n');
    const barLines = lines.filter((line) => line.startsWith('|') && line.endsWith('|'));

    // Count-in measure + two music bars
    expect(barLines).toHaveLength(3);
    expect(barLines.slice(1)).toHaveLength(2);

    // The count-in measure holds only rests (no drum notes), with sticking annotations
    expect(barLines[0]).toMatch(/"_R"z4/);
    expect(barLines[0]).toMatch(/"_L"z4/);
    expect(barLines[0]).not.toMatch(/[FcdeA]/);

    // Without sticking, the count-in measure is four plain quarter rests
    const noSticking = generateMusic({ ...baseSettings, bars: 1, sticking: false });
    const firstBar = noSticking.split('\n').find((line) => line.startsWith('|'));
    expect(firstBar).toBe('| z4 z4 z4 z4 |');
  });

  it('omits the count-in bar when countIn is off', () => {
    const abc = generateMusic({ ...baseSettings, bars: 2, countIn: false });
    const barLines = abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));

    // Just the two music bars, no leading count-in measure
    expect(barLines).toHaveLength(2);
    expect(barLines[0]).not.toMatch(/z4/);
    expect(barLines[0]).toMatch(/[FcdeA]/);
  });
});

describe('generateFlashcard', () => {
  it('sticks flashcards too, starting on the right hand', () => {
    const abc = generateFlashcard({ ...baseSettings, mode: 'flashcard' });

    const annotations = abc.match(/"_[RL]"/g) ?? [];
    expect(annotations).toEqual(['"_R"', '"_L"', '"_R"', '"_L"']);
  });
});
