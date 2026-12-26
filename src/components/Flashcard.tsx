import { Box, Button, Card, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { drawMusic } from '../composables/drawMusic';
import { nextFlashcard } from '../composables/generateMusic';
import type { Settings } from '../types';

interface FlashcardProps {
  settings: Settings;
  playing: boolean;
}

export default function Flashcard({ settings, playing }: FlashcardProps) {
  const outputRef = useRef<HTMLDivElement>(null);

  // The current card's ABC source; regenerating it re-renders the notation.
  const [card, setCard] = useState(() => nextFlashcard(settings));

  useEffect(() => {
    setCard((prev) => nextFlashcard(settings, prev));
  }, [settings]);

  useEffect(() => {
    const el = outputRef.current;
    if (!el) return;
    drawMusic(el, card);
  }, [card]);

  // Auto-advance: while playing, move to a new card every settings.cardSeconds seconds.
  // `card` is a dependency so a manual "Next" also restarts the countdown.
  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      setCard(nextFlashcard(settings, card));
    }, settings.cardSeconds * 1000);
    return () => window.clearTimeout(id);
  }, [playing, settings, card]);

  const handleNext = () => {
    setCard((prev) => nextFlashcard(settings, prev));
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        width: '100%',
        height: '100%',
        m: 0,
        pb: '80px', // clears the fixed Next button pinned to the bottom
      }}
    >
      <Card
        sx={{
          width: '100%',
          maxWidth: '100%',
          minHeight: 0,
          flex: 1,
          bgcolor: 'background.paper',
          borderRadius: 2,
          p: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Box
          ref={outputRef}
          id="flashcard-output"
          sx={{
            width: '100%',
            flex: 1,
            minHeight: '75vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'background.paper',
            borderRadius: 1,
          }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mt: 1 }}>
          One random 4-semiquaver group — tap “Next” for another
        </Typography>
      </Card>
      {/* Pinned to the bottom so it's always reachable while the card scrolls.
           No background on the wrapper — only the contained button carries colour,
           so there's no white box behind it. */}
      <Box
        sx={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 1300,
          px: 2,
          py: 1,
        }}
      >
        <Button
          variant="contained"
          onClick={handleNext}
          size="large"
          fullWidth
          sx={{ minWidth: 48, minHeight: 48 }}
        >
          Next
        </Button>
      </Box>
    </Box>
  );
}
