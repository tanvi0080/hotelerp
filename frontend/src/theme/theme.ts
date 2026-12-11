import { alpha, createTheme } from '@mui/material/styles';
import type { ThemeMode } from '../context/ThemeModeContext';

export const createAppTheme = (mode: ThemeMode = 'light') => {
  const isDark = mode === 'dark';

  const primaryMain = isDark ? '#3B82F6' : '#1D4ED8';
  const primaryLight = isDark ? '#60A5FA' : '#3B82F6';
  const primaryDark = isDark ? '#1D4ED8' : '#1E3A8A';

  const bgDefault = isDark ? '#0B1120' : '#F4F7FB';
  const bgPaper = isDark ? '#111827' : '#FFFFFF';
  const borderSubtle = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
  const textPrimary = isDark ? '#F1F5F9' : '#0F172A';
  const textSecondary = isDark ? '#94A3B8' : '#475569';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: primaryMain,
        light: primaryLight,
        dark: primaryDark,
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: isDark ? '#38BDF8' : '#0284C7',
        light: '#7DD3FC',
        dark: '#0369A1',
        contrastText: isDark ? '#0F172A' : '#FFFFFF',
      },
      success: {
        main: isDark ? '#10B981' : '#059669',
        light: '#34D399',
        dark: '#047857',
      },
      warning: {
        main: isDark ? '#F59E0B' : '#D97706',
        light: '#FBBF24',
        dark: '#B45309',
      },
      error: {
        main: isDark ? '#F87171' : '#DC2626',
        light: '#FCA5A5',
        dark: '#B91C1C',
      },
      info: {
        main: isDark ? '#38BDF8' : '#0284C7',
      },
      divider: borderSubtle,
      background: {
        default: bgDefault,
        paper: bgPaper,
      },
      text: {
        primary: textPrimary,
        secondary: textSecondary,
      },
    },
    shape: {
      borderRadius: 14,
    },
    typography: {
      fontFamily: '"Inter", "Noto Sans Gujarati", system-ui, -apple-system, sans-serif',
      h4: {
        fontWeight: 800,
        letterSpacing: '-0.02em',
      },
      h5: {
        fontWeight: 800,
        fontSize: '1.35rem',
        letterSpacing: '-0.015em',
      },
      h6: {
        fontWeight: 700,
        fontSize: '1.05rem',
        letterSpacing: '-0.01em',
      },
      subtitle1: {
        fontWeight: 700,
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: bgDefault,
            color: textPrimary,
            transition: 'background-color 0.2s ease, color 0.2s ease',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            minHeight: 42,
            borderRadius: 12,
            paddingLeft: 18,
            paddingRight: 18,
            boxShadow: 'none',
            transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
            '&:hover': {
              boxShadow: '0 4px 14px rgba(29, 78, 216, 0.22)',
              transform: 'translateY(-1px)',
            },
            '&:active': {
              transform: 'translateY(0)',
            },
          },
          sizeSmall: {
            minHeight: 34,
            paddingLeft: 12,
            paddingRight: 12,
            borderRadius: 10,
          },
          sizeLarge: {
            minHeight: 48,
            fontSize: '0.98rem',
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            minWidth: 40,
            minHeight: 40,
            borderRadius: 10,
            transition: 'background-color 0.15s ease, transform 0.15s ease',
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          fullWidth: true,
          size: 'medium',
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.65)' : '#FFFFFF',
            transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: primaryLight,
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderWidth: 1.5,
            },
          },
          input: {
            paddingTop: 12,
            paddingBottom: 12,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 16,
            backgroundImage: 'none',
            backgroundColor: bgPaper,
            boxShadow: isDark
              ? '0 4px 20px rgba(0, 0, 0, 0.35)'
              : '0 1px 3px rgba(15, 23, 42, 0.05), 0 6px 20px rgba(30, 58, 138, 0.04)',
            border: `1px solid ${borderSubtle}`,
            transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 18,
            border: `1px solid ${borderSubtle}`,
          },
        },
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            '& .MuiTableCell-head': {
              fontWeight: 700,
              fontSize: '0.78rem',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: textSecondary,
              backgroundColor: isDark ? 'rgba(30, 41, 59, 0.7)' : '#F8FAFC',
              borderBottom: `1px solid ${borderSubtle}`,
            },
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            transition: 'background-color 0.14s ease',
            '&:hover': {
              backgroundColor: alpha(primaryMain, isDark ? 0.08 : 0.03),
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            borderRadius: 9,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 700,
            minHeight: 44,
          },
        },
      },
      MuiBottomNavigationAction: {
        styleOverrides: {
          root: {
            minWidth: 56,
            paddingTop: 6,
            paddingBottom: 6,
            borderRadius: 12,
            margin: '4px 2px',
            transition: 'all 0.15s ease',
            '&.Mui-selected': {
              color: primaryMain,
              backgroundColor: alpha(primaryMain, isDark ? 0.16 : 0.1),
            },
          },
          label: {
            fontSize: '0.7rem',
            fontWeight: 600,
            '&.Mui-selected': {
              fontSize: '0.72rem',
              fontWeight: 700,
            },
          },
        },
      },
    },
  });
};

export const theme = createAppTheme('light');
