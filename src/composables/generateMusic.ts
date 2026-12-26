import type { Settings } from '../types';
import { DRUMS } from './drums';

/**
 * The five 4-semiquaver rhythm groups, in ABC notation:
 * `x` = note (replaced with a random drum) and `z` = rest.
 */
export const PATTERNS = ['xxxx', 'zxxx', 'xzxx', 'xxzx', 'xxxz'];

/** Beats in the count-in measure (4/4 time = four quarter-note beats). */
export const COUNT_IN_BEATS = 4;

/** Generate a flashcard that differs from the previous one (if provided). */
export function nextFlashcard(settings: Settings, previous?: string): string {
  let flashcard = generateFlashcard(settings);
  // Prevent the same card twice in a row; retry a bounded number of times.
  for (
    let attempts = 0;
    previous !== undefined && flashcard === previous && attempts < 20;
    attempts++
  ) {
    flashcard = generateFlashcard(settings);
  }
  // If all retries collided (only one possible card), fall back to the generated one.
  return flashcard;
}

function randomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/** Alternating hand sticking for the played positions of a group, starting on the right. */
const STICKING = ['R', 'L'] as const;

/**
 * Build one 4-semiquaver group. When `sticking` is true every *played* position
 * (a note, never a rest) carries an ABC annotation rendered below the stave
 * (`_` inside the quotes makes abcjs hang the annotation below the note):
 * - kick drum notes (`F`, played with the foot) are annotated `"_F"`
 * - other notes alternate `"_R"` / `"_L"`, starting on the right hand and
 *   advancing only on played notes — rests and kick drums don't change the hand.
 * Rests are plain `z` with no annotation. Positions are joined without spaces
 * so the four semiquavers stay beamed together.
 */
function buildGroup(drumIds: string[], sticking: boolean): string {
  const drums = DRUMS.filter((drum) => drumIds.includes(drum.id));
  if (drums.length === 0) return 'zzzz';
  const pickNote = () => randomItem(drums).abc;
  const group = randomItem(PATTERNS).replace(/x/g, pickNote);
  if (!sticking) return group;

  let hand = 0;
  return group
    .split('')
    .map((ch) => {
      if (ch === 'z') return 'z'; // rests are never annotated
      if (ch === 'F') return `"_F"F`; // kick drum: foot, not a hand
      const annotation = `"_${STICKING[hand % 2]}"`;
      hand += 1;
      return `${annotation}${ch}`;
    })
    .join('');
}

/**
 * Build the count-in measure: one full 4/4 bar of quarter rests played before bar 1,
 * so the count-in is part of the notation itself rather than an injected silent measure.
 * The count-in is all rests, so it carries no sticking annotations — rests are never
 * annotated, for hands or feet.
 */
function countInMeasure(): string {
  // `L:1/16` => each `z4` is one quarter-note rest; four of them fill a 4/4 measure.
  return ['z4', 'z4', 'z4', 'z4'].join(' ');
}

function abcHeader(bpm: number): string[] {
  return [
    'X:1',
    'L:1/16',
    'M:4/4',
    `Q:1/4=${bpm}`,
    'K:C clef=perc',
    'V: hands, stem=up',
    '%%stretchlast 1',
  ];
}

/**
 * Generate a complete ABC source string for the given settings.
 * When `countIn` is on, a count-in measure of rests leads, then `bars`
 * complete 4/4 bars follow (four groups each).
 */
export function generateMusic(settings: Settings): string {
  const { bpm, bars, drumIds, sticking, countIn } = settings;
  const barLines: string[] = [];
  if (countIn) {
    barLines.push(`| ${countInMeasure()} |`);
  }

  for (let i = 0; i < bars; i++) {
    const g1 = buildGroup(drumIds, sticking);
    const g2 = buildGroup(drumIds, sticking);
    const g3 = buildGroup(drumIds, sticking);
    const g4 = buildGroup(drumIds, sticking);
    barLines.push(`| ${g1} ${g2} ${g3} ${g4} |`);
  }

  return [...abcHeader(bpm), ...barLines].join('\n');
}

/** Generate a single random 4-semiquaver group for flashcard mode. */
export function generateFlashcard(settings: Settings): string {
  const { bpm, drumIds, sticking } = settings;
  const group = buildGroup(drumIds, sticking);
  return [...abcHeader(bpm), `| ${group} |`].join('\n');
}
