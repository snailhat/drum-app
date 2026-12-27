import { Box } from '@mui/material';
import type { NoteTimingEvent, TimingCallbacksPosition, TuneObject, TuneObjectArray } from 'abcjs';
import { TimingCallbacks } from 'abcjs';
import { useCallback, useEffect, useRef, useState } from 'react';
import { drawMusic } from '../composables/drawMusic';
import { generateMusic } from '../composables/generateMusic';
import type { Settings } from '../types';

interface SheetMusicProps {
  settings: Settings;
  playing: boolean;
  onEnd?: () => void;
}

/** Colour of the playback cursor (playhead) line. */
const CURSOR_STROKE = '#d32f2f';

/**
 * Timing callbacks per beat. With `L:1/16` each subdivision is a semiquaver,
 * so the playhead moves at semiquaver resolution; abcjs already interpolates
 * its position within each event gap.
 */
const BEAT_SUBDIVISIONS = 16;

interface PositionSample {
  t: number; // performance.now() timestamp of the sample
  left: number;
  top: number;
  height: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export default function SheetMusic({ settings, playing, onEnd }: SheetMusicProps) {
  const outputRef = useRef<HTMLDivElement>(null);
  const timingRef = useRef<TimingCallbacks | null>(null);
  const startedRef = useRef(false);
  const playingRef = useRef(playing);
  const [visualObj, setVisualObj] = useState<TuneObjectArray | null>(null);

  // The SVG <line> playhead, drawn into abcjs's single rendered SVG.
  const cursorRef = useRef<SVGLineElement | null>(null);
  // Last two beat-callback samples, interpolated between frames.
  const samplesRef = useRef<PositionSample[]>([]);
  const frameRef = useRef<number | null>(null);
  const loopRef = useRef(() => {});

  // Keep the latest onEnd without re-creating the timing callbacks.
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const cancelFrame = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const hideCursor = useCallback(() => {
    if (cursorRef.current) cursorRef.current.style.display = 'none';
  }, []);

  const drawPosition = useCallback((sample: PositionSample) => {
    const line = cursorRef.current;
    if (!line) return;
    line.setAttribute('x1', String(sample.left));
    line.setAttribute('x2', String(sample.left));
    line.setAttribute('y1', String(sample.top));
    line.setAttribute('y2', String(sample.top + sample.height));
    line.style.display = 'block';
  }, []);

  // Move the playhead smoothly between (and briefly beyond) the discrete
  // samples abcjs supplies on each beat subdivision.
  loopRef.current = () => {
    const samples = samplesRef.current;
    const now = performance.now();
    const p1 = samples[samples.length - 1];
    const p0 = samples[samples.length - 2];
    if (!p1) {
      frameRef.current = requestAnimationFrame(() => loopRef.current());
      return;
    }
    let alpha = p0 ? (now - p0.t) / (p1.t - p0.t) : 0;
    if (!Number.isFinite(alpha) || alpha < 0) alpha = 0;
    drawPosition({
      t: now,
      left: p0 ? lerp(p0.left, p1.left, alpha) : p1.left,
      top: p0 ? lerp(p0.top, p1.top, alpha) : p1.top,
      height: p0 ? lerp(p0.height, p1.height, alpha) : p1.height,
    });
    frameRef.current = requestAnimationFrame(() => loopRef.current());
  };

  const startFrame = useCallback(() => {
    cancelFrame();
    samplesRef.current = [];
    frameRef.current = requestAnimationFrame(() => loopRef.current());
  }, [cancelFrame]);

  const handleEvent = useCallback(
    (ev: NoteTimingEvent | null) => {
      if (ev === null) {
        // End of the tune.
        startedRef.current = false;
        cancelFrame();
        hideCursor();
        onEndRef.current?.();
        return undefined;
      }
      return undefined;
    },
    [cancelFrame, hideCursor]
  );

  const handleBeat = useCallback(
    (
      _beatNumber: number,
      _totalBeats: number,
      _totalTime: number,
      position: TimingCallbacksPosition
    ) => {
      if (position.left == null) {
        // Before the first positioned event — nothing to point at yet.
        hideCursor();
        return;
      }
      const sample: PositionSample = {
        t: performance.now(),
        left: position.left,
        top: position.top,
        height: position.height,
      };
      const samples = samplesRef.current;
      samples.push(sample);
      if (samples.length > 2) samples.shift();
      drawPosition(sample);
    },
    [hideCursor, drawPosition]
  );

  /** Append a single SVG <line> playhead into abcjs's rendered SVG. */
  const setupCursor = useCallback((tune: TuneObject) => {
    if (cursorRef.current) cursorRef.current.remove();

    // With `responsive: 'resize'` abcjs renders one SVG containing every staff
    // line, stacked vertically. `tune.engraver.svgs[0]` is that SVG.
    const svg = (tune.engraver as { svgs?: SVGElement[] } | undefined)?.svgs?.[0];
    if (!svg) return;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('class', 'playback-cursor no-print');
    line.setAttribute('stroke', CURSOR_STROKE);
    line.setAttribute('stroke-width', '2');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('pointer-events', 'none');
    line.setAttribute('aria-hidden', 'true');
    line.style.display = 'none';
    svg.appendChild(line);
    cursorRef.current = line;
  }, []);

  // Draw the music whenever settings change.
  useEffect(() => {
    const el = outputRef.current;
    if (!el) return;
    const rendered = drawMusic(el, generateMusic(settings));
    setVisualObj(rendered);
    const tune = rendered?.[0];
    if (tune) setupCursor(tune);
  }, [settings, setupCursor]);

  // Create the playback controller for the rendered tune.
  useEffect(() => {
    if (!visualObj) return;

    const tune = visualObj[0];
    const tc = new TimingCallbacks(tune, {
      qpm: settings.bpm,
      // The ABC leads with a count-in measure of rests (see generateMusic);
      // abcjs fires an event for each rest, so the cursor moves through it too.
      extraMeasuresAtBeginning: 0,
      beatSubdivisions: BEAT_SUBDIVISIONS,
      eventCallback: handleEvent,
      beatCallback: handleBeat,
    });
    timingRef.current = tc;

    // A fresh tune while playing: start it right away.
    if (playingRef.current) {
      tc.start();
      startedRef.current = true;
      startFrame();
    }

    return () => {
      timingRef.current = null;
      cancelFrame();
      tc.stop();
    };
  }, [visualObj, settings.bpm, handleEvent, handleBeat, startFrame, cancelFrame]);

  // Drive playback from the play/pause state.
  useEffect(() => {
    playingRef.current = playing;
    const tc = timingRef.current;

    if (playing) {
      tc?.start();
      startedRef.current = true;
      startFrame();
    } else {
      if (startedRef.current) {
        tc?.pause();
        startedRef.current = false;
      }
      cancelFrame();
      hideCursor();
    }
  }, [playing, startFrame, cancelFrame, hideCursor]);

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 0,
      }}
    >
      <Box
        ref={outputRef}
        component="main"
        id="output"
        className="Music Current"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.paper',
          borderRadius: 2,
          width: '100%',
          height: '100%',
          minHeight: 0,
          overflowX: 'auto',
        }}
      />
    </Box>
  );
}
