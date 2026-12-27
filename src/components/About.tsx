import { Box, Link, Typography } from '@mui/material';

export default function About() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 0.5 }}>
      <Typography variant="h6">About Drum Practice</Typography>
      <Typography variant="body2">
        A drum practice app that generates random rhythm patterns as ABC music notation. Patterns
        can be viewed as sheet music or as flashcards.
      </Typography>
      <Typography variant="body2">
        <Link
          href="https://github.com/snailhat/drum-app"
          target="_blank"
          rel="noreferrer"
          variant="body2"
        >
          GitHub repo
        </Link>
      </Typography>
      <Typography variant="body2">License: GPL-3.0</Typography>
    </Box>
  );
}
