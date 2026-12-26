import { describe, expect, it, vi } from 'vitest';
import type { Settings } from '../types';
import { DRUMS } from './drums';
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
  it('produces a valid ABC header with no tempo marking', () => {
    const abc = generateMusic({ ...baseSettings, bpm: 72 });

    expect(abc).toContain('X:1');
    expect(abc).toContain('L:1/16');
    expect(abc).toContain('M:4/4');
    expect(abc).toContain('K:C clef=perc');
    // BPM is playback-only; it no longer appears in the rendered notation.
    expect(abc).not.toContain('Q:1/4=');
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

  it('alternates the hand across every position; rests and kicks skip it', () => {
    const abc = generateMusic({
      ...baseSettings,
      bars: 30,
      drumIds: DRUMS.map((drum) => drum.id),
    });

    // The hand alternates R, L, R, L across every position of a group, starting
    // on the right. A note plays the current hand ("_R" on even positions,
    // "_L" on odd ones). A rest skips the hand and stays bare (`z`); a kick
    // drum skips the hand too and is annotated "_F" (foot). Each position —
    // note, rest or kick — consumes one step of the alternation, so e.g.
    // `xzxx` is `r-rl` and `zxxx` is `-lrl`.
    expect(barLines(abc)[0]).not.toMatch(/"/);
    const expectedAnnotation = (position: number) => `"_${position % 2 === 0 ? 'R' : 'L'}"`;
    barLines(abc)
      .slice(1)
      .forEach((bar) => {
        const groups = bar.slice(1, -1).trim().split(' '); // strip the surrounding '|'
        groups.forEach((group) => {
          let position = 0;
          const tokens = group.match(/"_[RLF]"|z/g) ?? [];
          tokens.forEach((token) => {
            if (token !== '"_F"' && token !== 'z') {
              expect(token).toBe(expectedAnnotation(position));
            }
            position += 1;
          });
          expect(position).toBeLessThanOrEqual(4);
        });
      });
  });

  it('renders the documented sticking patterns exactly', () => {
    // Force a specific pattern (first Math.random() call) and a single drum
    // (subsequent calls), so the single flashcard group is deterministic.
    const withPattern = (patternIndex: number, drumIds: string[]) => {
      const random = vi.spyOn(Math, 'random');
      random.mockReturnValueOnce(patternIndex / 5 + 0.05); // floor(v * 5) === patternIndex
      random.mockReturnValue(0); // always the first selected drum
      try {
        return generateFlashcard({
          ...baseSettings,
          mode: 'flashcard',
          drumIds,
        });
      } finally {
        random.mockRestore();
      }
    };

    // snare is 'c': xxxx -> rlrl
    expect(withPattern(0, ['snare'])).toContain('| "_R"c"_L"c"_R"c"_L"c |');
    // xzxx -> r-rl (the rest skips the left hand)
    expect(withPattern(2, ['snare'])).toContain('| "_R"cz"_R"c"_L"c |');
    // zxxx -> -lrl (the rest skips the right hand)
    expect(withPattern(1, ['snare'])).toContain('| z"_L"c"_R"c"_L"c |');
  });

  it('treats kick drums like rests for the hand: they skip it and stay "_F"', () => {
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValueOnce(0.45); // pattern 'xzxx'
    random.mockReturnValue(0); // kick drum ('F') for every note
    try {
      const abc = generateFlashcard({
        ...baseSettings,
        mode: 'flashcard',
        drumIds: ['kick'],
      });
      // xzxx on kick -> F z F F: kicks skip the hand, never become R/L
      expect(abc).toContain('| "_F"Fz"_F"F"_F"F |');
    } finally {
      random.mockRestore();
    }

    // All-kick group: every kick is "_F", none alternate as hands
    const random2 = vi.spyOn(Math, 'random');
    random2.mockReturnValueOnce(0); // pattern 'xxxx'
    random2.mockReturnValue(0); // kick drum
    try {
      const abc = generateFlashcard({
        ...baseSettings,
        mode: 'flashcard',
        drumIds: ['kick'],
      });
      expect(abc).toContain('| "_F"F"_F"F"_F"F"_F"F |');
      expect(abc).not.toMatch(/"_[RL]"/);
    } finally {
      random2.mockRestore();
    }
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
  it('sticks flashcards too, alternating the hand across every position', () => {
    const abc = generateFlashcard({ ...baseSettings, mode: 'flashcard' });

    // One group: four positions max. The hand alternates R, L, R, L across
    // them; notes take the current hand, rests skip it (bare `z`) and kicks
    // skip it ("_F"), so annotations need not strictly alternate when the
    // group contains rests or kicks.
    const group = abc.split('\n').pop() ?? '';
    let position = 0;
    const tokens = group.match(/"_[RLF]"|z/g) ?? [];
    tokens.forEach((token) => {
      if (token !== '"_F"' && token !== 'z') {
        expect(token).toBe(`"_${position % 2 === 0 ? 'R' : 'L'}"`);
      }
      position += 1;
    });
    expect(position).toBeLessThanOrEqual(4);
    expect(abc).not.toMatch(/"z/);
  });
});
