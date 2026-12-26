import type { Settings } from '../types';
import { DRUMS } from './drums';

/**
 * The five 4-semiquaver rhythm groups, in ABC notation:
 * `x` = note (replaced with a random drum) and `z` = rest.
 */
export const PATTERNS = ['xxxx', 'zxxx', 'xzxx', 'xxzx', 'xxxz'];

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

/** Alternating hand sticking for the four positions of a group, starting on the right. */
const STICKING = ['R', 'L'] as const;

/**
 * Build one 4-semiquaver group. When `sticking` is true every position
 * (notes *and* rests) carries its ABC annotation ("R" or "L") rendered below
 * the stave (`_` inside the quotes makes abcjs hang the annotation below the
 * note/rest instead of above). Positions are joined without spaces so the four
 * semiquavers stay beamed together.
 */
function buildGroup(drumIds: string[], sticking: boolean): string {
  const drums = DRUMS.filter((drum) => drumIds.includes(drum.id));
  if (drums.length === 0) return sticking ? '"_R"z"_L"z"_R"z"_L"z' : 'zzzz';
  const pickNote = () => randomItem(drums).abc;
  const group = randomItem(PATTERNS).replace(/x/g, pickNote);
  if (!sticking) return group;
  return group
    .split('')
    .map((ch, i) => `"_${STICKING[i % 2]}"${ch}`)
    .join('');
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
 * `bars` counts complete 4/4 bars; each bar is filled with four 4-semiquaver groups.
 */
export function generateMusic(settings: Settings): string {
  const { bpm, bars, drumIds, sticking } = settings;
  const barLines: string[] = [];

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
