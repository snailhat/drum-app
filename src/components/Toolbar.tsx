import {
  Info as InfoIcon,
  Pause,
  PlayArrow,
  Print as PrintIcon,
  Refresh,
  Settings as SettingsIcon,
} from '@mui/icons-material';
import {
  AppBar,
  Box,
  IconButton,
  Toolbar as MuiToolbar,
  Paper,
  Popover,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import { useState } from 'react';
import type { Mode, Settings } from '../types';
import About from './About';
import SettingsContent from './Settings';

interface ToolbarProps {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  playing: boolean;
  togglePlay: () => void;
  onReload: () => void;
}

export default function Toolbar({
  settings,
  setSettings,
  playing,
  togglePlay,
  onReload,
}: ToolbarProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [aboutAnchorEl, setAboutAnchorEl] = useState<null | HTMLElement>(null);
  const [spinning, setSpinning] = useState(false);

  const handleReload = () => {
    setSpinning(true);
    onReload();
    window.setTimeout(() => setSpinning(false), 600);
  };

  const handleModeChange = (_event: React.MouseEvent<HTMLElement>, value: Mode | null) => {
    // Ignore clicks on the already-selected button (exclusive group passes null)
    if (value) {
      setSettings((prev) => ({ ...prev, mode: value }));
    }
  };

  return (
    <Box className="no-print" sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', p: 1 }}>
      <AppBar
        position="static"
        color="inherit"
        elevation={3}
        sx={{ position: 'fixed', top: 8, left: 8, right: 8, zIndex: 1300, borderRadius: 2 }}
      >
        <MuiToolbar
          sx={{ justifyContent: 'space-between', gap: 1, minHeight: 56, flexWrap: 'wrap', py: 0.5 }}
        >
          {/* Play / pause + reload */}
          <Box
            sx={{
              display: 'flex',
              gap: 0.5,
              borderRadius: 999,
              bgcolor: 'rgba(0, 0, 0, 0.06)',
              p: 0.5,
              alignItems: 'center',
            }}
          >
            <IconButton size="large" color="inherit" onClick={togglePlay} aria-label="Play / pause">
              {playing ? <Pause fontSize="large" /> : <PlayArrow fontSize="large" />}
            </IconButton>

            {settings.mode !== 'flashcard' && (
              <IconButton
                size="large"
                color="inherit"
                onClick={handleReload}
                aria-label="Reload music"
              >
                <Refresh
                  fontSize="large"
                  sx={{
                    animation: spinning ? 'spin 0.6s linear' : 'none',
                    '@keyframes spin': {
                      from: { transform: 'rotate(0deg)' },
                      to: { transform: 'rotate(360deg)' },
                    },
                  }}
                />
              </IconButton>
            )}
          </Box>

          {/* Mode toggle */}
          <ToggleButtonGroup
            exclusive
            value={settings.mode}
            onChange={handleModeChange}
            aria-label="Output mode"
            sx={{
              mx: 1,
              p: 0.5,
              borderRadius: 999,
              bgcolor: 'rgba(0, 0, 0, 0.06)',
              '& .MuiToggleButtonGroup-grouped': {
                px: 2,
                border: 0,
                minHeight: 48,
                color: 'text.primary',
                fontWeight: 'bold',
                '&:hover': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                },
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '&:hover': {
                    bgcolor: 'primary.main',
                  },
                },
              },
              '& .MuiToggleButtonGroup-firstButton': {
                borderTopLeftRadius: 999,
                borderBottomLeftRadius: 999,
              },
              '& .MuiToggleButtonGroup-lastButton': {
                borderTopRightRadius: 999,
                borderBottomRightRadius: 999,
                marginLeft: 0.5,
                borderLeft: 0,
              },
            }}
          >
            <ToggleButton value="sheet" aria-label="Sheet Music">
              Sheet Music
            </ToggleButton>
            <ToggleButton value="flashcard" aria-label="Flashcards">
              Flashcards
            </ToggleButton>
          </ToggleButtonGroup>

          {/* Print + settings + about */}
          <Box
            sx={{
              display: 'flex',
              gap: 0.5,
              borderRadius: 999,
              bgcolor: 'rgba(0, 0, 0, 0.06)',
              p: 0.5,
              alignItems: 'center',
            }}
          >
            {settings.mode === 'sheet' && (
              <IconButton
                size="large"
                color="inherit"
                onClick={() => window.print()}
                aria-label="Print sheet music"
              >
                <PrintIcon fontSize="large" />
              </IconButton>
            )}
            <IconButton
              size="large"
              color="inherit"
              onClick={(event) => setAnchorEl(event.currentTarget)}
              aria-label="Open settings"
            >
              <SettingsIcon fontSize="large" />
            </IconButton>
            <IconButton
              size="large"
              color="inherit"
              onClick={(event) => setAboutAnchorEl(event.currentTarget)}
              aria-label="About this app"
            >
              <InfoIcon fontSize="large" />
            </IconButton>
          </Box>

          <Popover
            open={Boolean(anchorEl)}
            anchorEl={anchorEl}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            transformOrigin={{ vertical: 'top', horizontal: 'center' }}
          >
            <Paper elevation={3} sx={{ p: 2, minWidth: 340 }}>
              <SettingsContent settings={settings} onChange={setSettings} />
            </Paper>
          </Popover>

          <Popover
            open={Boolean(aboutAnchorEl)}
            anchorEl={aboutAnchorEl}
            onClose={() => setAboutAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            transformOrigin={{ vertical: 'top', horizontal: 'center' }}
          >
            <Paper elevation={3} sx={{ p: 2, minWidth: 340 }}>
              <About />
            </Paper>
          </Popover>
        </MuiToolbar>
      </AppBar>
    </Box>
  );
}
