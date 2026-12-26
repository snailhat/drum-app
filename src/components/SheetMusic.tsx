import { Box } from '@mui/material';
import type { NoteTimingEvent, TuneObjectArray } from 'abcjs';
import { TimingCallbacks } from 'abcjs';
import { useEffect, useRef, useState } from 'react';
import { drawMusic } from '../composables/drawMusic';
import { COUNT_IN_BEATS, generateMusic } from '../composables/generateMusic';
import type { Settings } from '../types';

interface SheetMusicProps {
  settings: Settings;
  playing: boolean;
  onEnd?: () => void;
}

export default function SheetMusic({ settings, playing, onEnd }: SheetMusicProps) {
  const outputRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const timingRef = useRef<TimingCallbacks | null>(null);
  const startedRef = useRef(false);
  const playingRef = useRef(playing);
  // False while the 1-4 count-in is running; the cursor only moves once it is done.
  const countInDoneRef = useRef(false);
  const [visualObj, setVisualObj] = useState<TuneObjectArray | null>(null);
  // True once the count-in bar has played; the cursor stays hidden until then.
  // When count-in is off there's nothing to wait for.
  countInDoneRef.current = !settings.countIn;

  // Keep the latest onEnd without re-creating the timing callbacks.
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  // Draw the music whenever settings change.
  useEffect(() => {
    const el = outputRef.current;
    if (!el) return;
    const rendered = drawMusic(el, generateMusic(settings));
    setVisualObj(rendered);
  }, [settings]);

  // Create the playback controller for the rendered tune.
  useEffect(() => {
    if (!visualObj) return;

    // Move the cursor to the current note's position.
    const handleEvent = (ev: NoteTimingEvent | null) => {
      if (!ev) {
        // End of the tune.
        startedRef.current = false;
        onEndRef.current?.();
        return undefined;
      }
      // Don't move the cursor while the count-in bar is still playing.
      if (!countInDoneRef.current) return undefined;
      const cursor = cursorRef.current;
      if (!cursor) return undefined;
      const noteEl = ev.elements?.[0]?.[0];
      if (!noteEl || typeof noteEl.getBoundingClientRect !== 'function') return undefined;
      const rect = noteEl.getBoundingClientRect();
      const container = containerRef.current?.getBoundingClientRect();
      if (!container) return undefined;
      cursor.style.display = 'block';
      cursor.style.left = `${rect.left - container.left}px`;
      cursor.style.top = `${rect.top - container.top}px`;
      cursor.style.height = `${Math.max(rect.height, 8)}px`;
      return undefined;
    };

    const tune = visualObj[0];
    // Reset count-in state for a fresh tune. When count-in is off there's no bar to
    // wait for, so the cursor can move straight away.
    countInDoneRef.current = !settings.countIn;
    const tc = new TimingCallbacks(tune, {
      qpm: settings.bpm,
      // The ABC leads with an optional count-in measure of rests (see generateMusic);
      // no injected silent measures are needed. abcjs fires beatCallback for each beat,
      // including the count-in's four beats, so we can mark the count-in as done once
      // they've passed. The cursor stays hidden until then.
      extraMeasuresAtBeginning: 0,
      eventCallback: handleEvent,
      beatCallback: (beatNumber, _totalBeats, _totalTime) => {
        if (beatNumber >= COUNT_IN_BEATS) {
          countInDoneRef.current = true;
        }
      },
    });
    timingRef.current = tc;

    // A fresh tune while playing: start it right away.
    if (playingRef.current) {
      tc.start();
      startedRef.current = true;
    }

    return () => {
      timingRef.current = null;
      tc.stop();
    };
  }, [visualObj, settings.bpm, settings.countIn]);

  // Drive playback from the play/pause state.
  useEffect(() => {
    playingRef.current = playing;
    const tc = timingRef.current;
    if (playing) {
      tc?.start();
      startedRef.current = true;
    } else {
      if (startedRef.current) {
        tc?.pause();
        startedRef.current = false;
      }
      if (cursorRef.current) cursorRef.current.style.display = 'none';
    }
  }, [playing]);

  return (
    <Box
      ref={containerRef}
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
      <Box
        ref={cursorRef}
        aria-hidden
        className="no-print"
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 2,
          height: 0,
          bgcolor: 'primary.main',
          display: 'none',
          pointerEvents: 'none',
          zIndex: 1,
        }}
      />
    </Box>
  );
}
