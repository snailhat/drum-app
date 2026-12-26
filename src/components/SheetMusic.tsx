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
  const countInRef = useRef<HTMLDivElement>(null);
  const timingRef = useRef<TimingCallbacks | null>(null);
  const startedRef = useRef(false);
  const playingRef = useRef(playing);
  // False while the 1-4 count-in is running; the cursor only moves once it is done.
  const countInDoneRef = useRef(false);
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
      // Don't move the cursor while the count-in is still showing.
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

    // Count-in: show beats 1..4 centered in the middle of the screen, then hide
    // and let the cursor start moving.
    const handleBeat = (beatNumber: number) => {
      const countIn = countInRef.current;
      if (!countIn) return;
      const container = containerRef.current?.getBoundingClientRect();
      if (!container) return;
      if (beatNumber < COUNT_IN_BEATS) {
        countIn.textContent = String(beatNumber + 1);
        countIn.style.display = 'block';
        countIn.style.left = `${container.width / 2}px`;
        countIn.style.top = `${container.height / 2}px`;
        countIn.style.transform = 'translate(-50%, -50%)';
      } else {
        countIn.style.display = 'none';
        countInDoneRef.current = true;
      }
    };

    const tune = visualObj[0];
    // Reset count-in state for a fresh tune (cursor only moves after count-in completes).
    countInDoneRef.current = false;
    const tc = new TimingCallbacks(tune, {
      qpm: settings.bpm,
      // The ABC now leads with a real count-in measure of rests (see generateMusic),
      // so no injected silent measures are needed. abcjs still fires beatCallback for
      // each of the count-in's four beats (to show the 1-4 numbers), while eventCallback
      // fires for the rests — the cursor stays hidden until the count-in finishes.
      extraMeasuresAtBeginning: 0,
      eventCallback: handleEvent,
      beatCallback: (beatNumber, _totalBeats, _totalTime) => {
        handleBeat(beatNumber);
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
      if (countInRef.current) countInRef.current.style.display = 'none';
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
      <Box
        ref={countInRef}
        aria-hidden
        className="no-print"
        sx={{
          position: 'absolute',
          top: 0,
          left: 0,
          display: 'none',
          pointerEvents: 'none',
          zIndex: 2,
          fontSize: 128,
          fontWeight: 'bold',
          color: 'primary.main',
          textAlign: 'center',
          // Square-ish background with rounded corners so the digits stay
          // readable over the staves and noteheads.
          bgcolor: 'rgba(255, 255, 255, 0.9)',
          backdropFilter: 'blur(4px)',
          borderRadius: 12,
          px: 8,
          py: 4,
          boxShadow: '0 6px 16px rgba(0, 0, 0, 0.3)',
        }}
      />
    </Box>
  );
}
