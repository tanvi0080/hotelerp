import React from 'react';
import { Box, Button, Paper, Stack, Typography, alpha, useTheme } from '@mui/material';
import { Add } from '@mui/icons-material';
import { useNewActionShortcut } from '../../context/ShortcutContext';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  extra?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  actionLabel,
  onAction,
  extra,
}) => {
  useNewActionShortcut(onAction);
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'stretch', sm: 'center' },
        justifyContent: 'space-between',
        gap: 1.5,
        mb: 2.5,
      }}
    >
      <Box>
        <Typography variant="h5" fontWeight={800}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" mt={0.25}>
            {subtitle}
          </Typography>
        )}
      </Box>
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        flexWrap="wrap"
        useFlexGap
        sx={{ flexShrink: 0 }}
      >
        {extra}
        {actionLabel && onAction && (
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={onAction}
            sx={{
              width: { xs: '100%', sm: 'auto' },
              minWidth: { sm: 150 },
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {actionLabel}
          </Button>
        )}
      </Stack>
    </Box>
  );
};

interface StickySummaryBarProps {
  label: string;
  amount: string;
  secondaryText?: string;
  actionLabel: string;
  onAction: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export const StickySummaryBar: React.FC<StickySummaryBarProps> = ({
  label,
  amount,
  secondaryText,
  actionLabel,
  onAction,
  disabled,
  loading,
}) => {
  const theme = useTheme();

  return (
    <Paper
      elevation={6}
      className="no-print"
      sx={{
        position: 'sticky',
        bottom: { xs: 68, md: 16 },
        zIndex: 20,
        mt: 2,
        p: 1.5,
        borderRadius: 3,
        border: `1px solid ${alpha(theme.palette.primary.main, 0.35)}`,
        bgcolor:
          theme.palette.mode === 'dark'
            ? alpha(theme.palette.primary.main, 0.16)
            : alpha(theme.palette.primary.main, 0.06),
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.5,
      }}
    >
      <Box>
        <Typography variant="caption" color="text.secondary" fontWeight={700}>
          {label}
        </Typography>
        <Typography variant="h6" fontWeight={800} color="primary.main" lineHeight={1.1}>
          {amount}
        </Typography>
        {secondaryText && (
          <Typography variant="caption" color="text.secondary">
            {secondaryText}
          </Typography>
        )}
      </Box>
      <Button
        variant="contained"
        size="large"
        onClick={onAction}
        disabled={disabled || loading}
        sx={{ minWidth: 150, px: 2.5 }}
      >
        {loading ? 'Saving...' : actionLabel}
      </Button>
    </Paper>
  );
};
