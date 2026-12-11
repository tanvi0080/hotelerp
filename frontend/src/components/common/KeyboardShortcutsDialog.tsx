import React from 'react';
import {
  Box,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import { Close, Keyboard } from '@mui/icons-material';
import { GLOBAL_SHORTCUTS } from '../../context/ShortcutContext';

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsDialog: React.FC<KeyboardShortcutsDialogProps> = ({ open, onClose }) => {
  const theme = useTheme();
  const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform);

  const formatKeys = (keys: string) => (isMac ? keys.replace(/Ctrl/g, 'Cmd') : keys);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1.5 }}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              color: 'primary.main',
            }}
          >
            <Keyboard fontSize="small" />
          </Box>
          <Box>
            <Typography variant="h6" fontWeight={800} lineHeight={1.2}>
              Keyboard Shortcuts
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Navigate faster across HotelERP modules
            </Typography>
          </Box>
        </Stack>
        <IconButton onClick={onClose} aria-label="Close shortcuts dialog" size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ pt: 2 }}>
        <Stack spacing={1}>
          {GLOBAL_SHORTCUTS.map((s) => (
            <Box
              key={s.keys}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                px: 1.5,
                py: 1,
                borderRadius: 2,
                bgcolor: alpha(theme.palette.primary.main, 0.04),
                border: `1px solid ${theme.palette.divider}`,
              }}
            >
              <Typography variant="body2" fontWeight={600}>
                {s.label}
              </Typography>
              <Chip
                size="small"
                label={formatKeys(s.keys)}
                sx={{
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  bgcolor: theme.palette.background.paper,
                  border: `1px solid ${theme.palette.divider}`,
                }}
              />
            </Box>
          ))}
        </Stack>
        <Typography variant="caption" color="text.secondary" display="block" mt={2}>
          Shortcuts are automatically paused while typing in inputs, textareas, or open form dialogs.
        </Typography>
      </DialogContent>
    </Dialog>
  );
};
