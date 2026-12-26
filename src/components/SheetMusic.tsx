import { Box } from '@mui/material';
import type { NoteTimingEvent, TuneObjectArray } from 'abcjs';
import { TimingCallbacks } from 'abcjs';
import { useEffect, useRef, useState } from 'react';
import { drawMusic } from '../composables/drawMusic';
import { generateMusic } from '../composables/generateMusic';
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
  const [visualObj, setVisualObj] = useState<TuneObjectArray | null>(null);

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
    const tc = new TimingCallbacks(tune, {
      qpm: settings.bpm,
      // The ABC leads with an optional count-in measure of rests (see generateMusic);
      // no injected silent measures are needed. abcjs fires an event for each rest,
      // so the cursor moves through the count-in bar just like the rest of the tune.
      extraMeasuresAtBeginning: 0,
      eventCallback: handleEvent,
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
  }, [visualObj, settings.bpm]);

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
