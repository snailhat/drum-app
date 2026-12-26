import type { TuneObjectArray } from 'abcjs';
import { renderAbc } from 'abcjs';

/** Colours for the R/L sticking annotations. Matches the app theme primaries. */
const STICKING_COLORS: Record<'R' | 'L' | 'F', string> = {
  R: '#00acc1',
  L: '#d81b60',
  F: '#ffa000',
};

/**
 * Render an ABC source string into a target element or selector.
 * Returns the rendered tune objects, needed for playback timing (abcjs TimingCallbacks).
 */
export function drawMusic(target: HTMLElement | string, abc: string): TuneObjectArray | null {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;

  if (!el) return null;
  el.innerHTML = '';
  const visualObjs = renderAbc(el, abc, { responsive: 'resize' });
  colorStickingAnnotations(el);
  return visualObjs;
}

/** Colour the "R"/"L" sticking annotations that abcjs renders below notes/rests. */
function colorStickingAnnotations(el: HTMLElement): void {
  const texts = el.querySelectorAll<SVGTextElement>('text');
  texts.forEach((text) => {
    const label = (text.textContent ?? '').trim();
    if (label === 'R' || label === 'L' || label === 'F') {
      text.style.fill = STICKING_COLORS[label];
      text.style.fontWeight = 'bold';
    }
  });
}
