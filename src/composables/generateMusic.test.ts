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

const barLines = (abc: string) =>
  abc.split('\n').filter((line) => line.startsWith('|') && line.endsWith('|'));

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
    const bars = barLines(abc);
    expect(bars).toHaveLength(4);
    expect(bars.slice(1)).toHaveLength(3);
  });

  it('only uses notes from the selected drum kits and includes rests as z', () => {
    const abc = generateMusic({ ...baseSettings, bars: 5, drumIds: ['kick'] });

    // Kick maps to abc note 'F'; extract just the bar lines (skip the count-in measure)
    const bars = barLines(abc);
    const rawNotes = bars.slice(1).join(' ').replace(/[|\s]/g, '');
    const notes = rawNotes.replace(/"/g, '').replace(/_/g, '').replace(/[RL]/g, '');
    expect(notes).toMatch(/^[Fz]+$/);
    // At least one 'z' (rest) should appear somewhere
    expect(notes).toMatch(/z/);
    // Kick drum notes are annotated with "_F" (foot), never with R/L hand sticking
    expect(rawNotes).toMatch(/"_F"/);
    expect(rawNotes).not.toMatch(/"_[RL]"/);
  });

  it('annotates only notes, never rests', () => {
    const abc = generateMusic({ ...baseSettings, bars: 3 });

    // Positions inside a group are joined without spaces, so an annotated note
    // looks like `"_R"c` while a rest is a bare `z`. A quoted character is thus
    // never immediately followed by a rest.
    const bars = barLines(abc).slice(1);
    bars.forEach((bar) => {
      expect(bar).not.toMatch(/"z/);
    });
  });

  it('sticking starts on the right hand and alternates across the played notes', () => {
    const abc = generateMusic({ ...baseSettings, bars: 2 });

    // Annotations are rendered as "_R" / "_L" (the _ inside the quotes makes
    // abcjs hang them below the stave instead of above). Within each group they
    // appear on notes only and advance R, L, R, L... starting on the right hand;
    // each group starts afresh on the right hand. The count-in measure is all
    // rests, so it contributes no annotations.
    expect(barLines(abc)[0]).not.toMatch(/"/);
    barLines(abc)
      .slice(1)
      .forEach((bar) => {
        const groups = bar.slice(1, -1).trim().split(' '); // strip the surrounding '|'
        groups.forEach((group) => {
          const annotations = group.match(/"_[RL]"/g) ?? [];
          annotations.forEach((annotation, i) => {
            expect(annotation).toBe(i % 2 === 0 ? '"_R"' : '"_L"');
          });
        });
      });
  });

  it('keeps the four semiquavers of a group joined (no spaces inside a group)', () => {
    const abc = generateMusic({ ...baseSettings });

    const bars = barLines(abc);
    expect(bars).toHaveLength(2); // count-in measure + one music bar
    // The music bar is: | group1 group2 group3 group4 |
    const parts = bars[1].split(' ');
    expect(parts).toHaveLength(6); // '|', four groups, '|'
    parts.slice(1, -1).forEach((group) => {
      expect(group).not.toContain(' ');
      // A group holds at most four annotated positions (fewer when it has rests)
      expect((group.match(/"_[RL]"/g) ?? []).length).toBeLessThanOrEqual(4);
    });
  });

  it('omits sticking annotations when the setting is off', () => {
    const abc = generateMusic({ ...baseSettings, sticking: false });

    expect(abc).not.toMatch(/"/);
    const bars = barLines(abc);
    expect(bars[0]).not.toContain('"');
  });

  it('leads with a count-in measure of rests before the music bars', () => {
    const abc = generateMusic({ ...baseSettings, bars: 2 });
    const bars = barLines(abc);

    // Count-in measure + two music bars
    expect(bars).toHaveLength(3);
    expect(bars.slice(1)).toHaveLength(2);

    // The count-in measure holds only rests (no drum notes), bare with no
    // sticking annotations since rests are never annotated.
    expect(bars[0]).toBe('| z4 z4 z4 z4 |');
    expect(bars[0]).not.toMatch(/[FcdeA]/);

    // Without sticking, the count-in measure is four plain quarter rests
    const noSticking = generateMusic({ ...baseSettings, bars: 1, sticking: false });
    expect(barLines(noSticking)[0]).toBe('| z4 z4 z4 z4 |');
  });

  it('omits the count-in bar when countIn is off', () => {
    const abc = generateMusic({ ...baseSettings, bars: 2, countIn: false });
    const bars = barLines(abc);

    // Just the two music bars, no leading count-in measure
    expect(bars).toHaveLength(2);
    expect(bars[0]).not.toMatch(/z4/);
    expect(bars[0]).toMatch(/[FcdeA]/);
  });
});

describe('generateFlashcard', () => {
  it('sticks flashcards too, starting on the right hand', () => {
    const abc = generateFlashcard({ ...baseSettings, mode: 'flashcard' });

    const annotations = abc.match(/"_[RL]"/g) ?? [];
    annotations.forEach((annotation, i) => {
      expect(annotation).toBe(i % 2 === 0 ? '"_R"' : '"_L"');
    });
    // One group holds at most four notes, and rests are never annotated
    expect(annotations.length).toBeLessThanOrEqual(4);
    expect(abc).not.toMatch(/"z/);
  });
});
