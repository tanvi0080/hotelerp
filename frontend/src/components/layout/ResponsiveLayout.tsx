import React, { useMemo, useState } from 'react';
import {
  AppBar,
  Avatar,
  Badge,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  alpha,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  AccountCircle,
  AdminPanelSettings,
  Assessment,
  ChevronLeft,
  DarkMode,
  Dashboard as DashboardIcon,
  EventNote,
  History,
  Keyboard,
  LightMode,
  LocalFireDepartment,
  Logout,
  Menu as MenuIcon,
  Notifications,
  People,
  Receipt,
  ReceiptLong,
  RestaurantMenu,
  Settings,
  TrendingUp,
  Wallet,
  MoreHoriz,
  Badge as BadgeIcon,
} from '@mui/icons-material';
import { Outlet, useLocation } from 'react-router-dom';
import { SIDEBAR_NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import { useShortcuts } from '../../context/ShortcutContext';

const DRAWER_WIDTH = 276;
const MINI_DRAWER_WIDTH = 74;

const ICON_MAP: Record<string, React.ReactNode> = {
  '/': <DashboardIcon />,
  '/menu': <RestaurantMenu />,
  '/bookings': <EventNote />,
  '/production-invoices': <Receipt />,
  '/final-invoices': <ReceiptLong />,
  '/invoices': <History />,
  '/customers': <People />,
  '/expenses': <Wallet />,
  '/workers': <BadgeIcon />,
  '/reports/daily-sales': <Assessment />,
  '/trending-dishes': <LocalFireDepartment />,
  '/trending-categories': <TrendingUp />,
  '/alerts': <Notifications />,
  '/admins': <AdminPanelSettings />,
  '/profile': <AccountCircle />,
  '/settings': <Settings />,
};

export const ResponsiveLayout: React.FC = () => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();
  const { unreadCount } = useNotifications();
  const { mode, toggleTheme } = useThemeMode();
  const { openHelp, guardedNavigate } = useShortcuts();

  const visibleItems = useMemo(
    () => SIDEBAR_NAV_ITEMS.filter((item) => !item.permission || hasPermission(item.permission)),
    [hasPermission]
  );

  const currentItem =
    visibleItems.find((item) =>
      item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
    ) ?? visibleItems[0];

  const handleNavigate = (path: string) => {
    guardedNavigate(path);
    setMobileOpen(false);
  };

  const getBottomNavValue = () => {
    if (location.pathname === '/') return '/';
    if (location.pathname.startsWith('/bookings')) return '/bookings';
    if (location.pathname.startsWith('/production-invoices')) return '/production-invoices';
    if (location.pathname.startsWith('/invoices')) return '/invoices';
    return 'more';
  };

  const drawerWidth = desktopCollapsed ? MINI_DRAWER_WIDTH : DRAWER_WIDTH;

  const drawerContent = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: 'background.paper',
      }}
    >
      <Toolbar
        sx={{
          px: 2,
          minHeight: { xs: 58, sm: 64 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: desktopCollapsed && isDesktop ? 'center' : 'space-between',
          background:
            mode === 'dark'
              ? 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%)'
              : 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
          color: '#FFFFFF',
        }}
      >
        {(!desktopCollapsed || !isDesktop) && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 2,
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'rgba(255,255,255,0.16)',
              }}
            >
              <RestaurantMenu fontSize="small" />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={800} lineHeight={1.1}>
                HotelERP
              </Typography>
              <Typography variant="caption" sx={{ opacity: 0.85, fontSize: '0.7rem' }}>
                Restaurant Manager
              </Typography>
            </Box>
          </Box>
        )}
        {isDesktop && (
          <IconButton
            onClick={() => setDesktopCollapsed((prev) => !prev)}
            sx={{ color: 'inherit', '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' } }}
            aria-label="Toggle sidebar"
          >
            {desktopCollapsed ? <MenuIcon /> : <ChevronLeft />}
          </IconButton>
        )}
      </Toolbar>

      <Box sx={{ flex: 1, overflowY: 'auto', px: 1.25, py: 1.25 }}>
        <List disablePadding>
          {visibleItems.map((item) => {
                const isSelected =
                  item.path === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.path);
                const icon =
                  item.path === '/alerts' ? (
                    <Badge badgeContent={unreadCount} color="error" max={99}>
                      {ICON_MAP[item.path]}
                    </Badge>
                  ) : (
                    ICON_MAP[item.path]
                  );

                return (
                  <Tooltip
                    key={item.path}
                    title={
                      desktopCollapsed && isDesktop
                        ? `${item.label}${item.shortcut ? ` (${item.shortcut})` : ''}`
                        : ''
                    }
                    placement="right"
                  >
                    <ListItemButton
                      selected={isSelected}
                      onClick={() => handleNavigate(item.path)}
                      sx={{
                        borderRadius: 2.25,
                        mb: 0.4,
                        minHeight: 42,
                        position: 'relative',
                        justifyContent: desktopCollapsed && isDesktop ? 'center' : 'flex-start',
                        px: desktopCollapsed && isDesktop ? 1.5 : 1.5,
                        transition: 'all 0.15s ease',
                        '&.Mui-selected': {
                          bgcolor: alpha(theme.palette.primary.main, mode === 'dark' ? 0.2 : 0.1),
                          color: 'primary.main',
                          '& .MuiListItemIcon-root': { color: 'primary.main' },
                          '&::before': {
                            content: '""',
                            position: 'absolute',
                            left: 0,
                            top: 8,
                            bottom: 8,
                            width: 3.5,
                            borderRadius: 4,
                            bgcolor: 'primary.main',
                          },
                        },
                      }}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: desktopCollapsed && isDesktop ? 0 : 36,
                          color: isSelected ? 'primary.main' : 'text.secondary',
                        }}
                      >
                        {icon}
                      </ListItemIcon>
                      {(!desktopCollapsed || !isDesktop) && (
                        <>
                          <ListItemText
                            primary={item.label}
                            primaryTypographyProps={{
                              fontSize: '0.875rem',
                              fontWeight: isSelected ? 700 : 500,
                              noWrap: true,
                            }}
                          />
                          {isDesktop && item.shortcut && (
                            <Typography
                              variant="caption"
                              sx={{
                                ml: 0.75,
                                px: 0.65,
                                py: 0.15,
                                borderRadius: 1,
                                fontSize: '0.64rem',
                                fontFamily: 'monospace',
                                fontWeight: 700,
                                color: isSelected ? 'primary.main' : 'text.secondary',
                                bgcolor: alpha(theme.palette.text.primary, 0.05),
                                display: { xs: 'none', lg: 'inline-block' },
                              }}
                            >
                              {item.shortcut}
                            </Typography>
                          )}
                        </>
                      )}
                    </ListItemButton>
                  </Tooltip>
                );
              })}
        </List>
      </Box>

      <Divider />
      <Box sx={{ p: 1.5 }}>
        {(!desktopCollapsed || !isDesktop) && user && (
          <Box
            onClick={() => handleNavigate('/profile')}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.2,
              p: 1,
              mb: 1,
              borderRadius: 2.25,
              bgcolor: alpha(theme.palette.primary.main, mode === 'dark' ? 0.12 : 0.06),
              border: `1px solid ${theme.palette.divider}`,
              cursor: 'pointer',
              transition: 'background-color 0.15s ease',
              '&:hover': {
                bgcolor: alpha(theme.palette.primary.main, mode === 'dark' ? 0.18 : 0.1),
              },
            }}
          >
            <Avatar sx={{ bgcolor: 'primary.main', width: 34, height: 34, fontSize: 14, fontWeight: 700 }}>
              {user.name?.charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" fontWeight={700} noWrap>
                {user.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap display="block">
                {user.role?.name}
              </Typography>
            </Box>
          </Box>
        )}
        <ListItemButton
          onClick={() => {
            logout();
            guardedNavigate('/login');
          }}
          sx={{
            borderRadius: 2,
            color: 'error.main',
            minHeight: 42,
            justifyContent: desktopCollapsed && isDesktop ? 'center' : 'flex-start',
          }}
        >
          <ListItemIcon sx={{ minWidth: desktopCollapsed && isDesktop ? 0 : 36, color: 'error.main' }}>
            <Logout fontSize="small" />
          </ListItemIcon>
          {(!desktopCollapsed || !isDesktop) && (
            <ListItemText primary="Logout" primaryTypographyProps={{ fontWeight: 600, fontSize: '0.88rem' }} />
          )}
        </ListItemButton>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Top App Bar */}
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        className="no-print"
        sx={{
          width: isDesktop ? `calc(100% - ${drawerWidth}px)` : '100%',
          ml: isDesktop ? `${drawerWidth}px` : 0,
          borderBottom: `1px solid ${theme.palette.divider}`,
          bgcolor: alpha(theme.palette.background.paper, 0.9),
          backdropFilter: 'blur(12px)',
          transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
          }),
        }}
      >
        <Toolbar sx={{ px: { xs: 1.5, sm: 2.5 }, minHeight: { xs: 58, sm: 64 }, gap: 0.75 }}>
          {!isDesktop && (
            <IconButton
              edge="start"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              sx={{ mr: 0.5 }}
            >
              <MenuIcon />
            </IconButton>
          )}

          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="h6" noWrap fontWeight={800}>
              {currentItem?.label ?? 'HotelERP'}
            </Typography>
          </Box>

          <Stack direction="row" spacing={0.5} alignItems="center">
            {isDesktop && (
              <Tooltip title="Keyboard shortcuts (?)">
                <Chip
                  size="small"
                  icon={<Keyboard sx={{ fontSize: '16px !important' }} />}
                  label="Shortcuts (?)"
                  variant="outlined"
                  onClick={openHelp}
                  sx={{
                    mr: 0.5,
                    cursor: 'pointer',
                    borderColor: theme.palette.divider,
                    fontWeight: 600,
                    display: { xs: 'none', sm: 'inline-flex' },
                  }}
                />
              </Tooltip>
            )}

            <Tooltip title={mode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
              <IconButton onClick={toggleTheme} aria-label="Toggle light and dark theme">
                {mode === 'dark' ? <LightMode fontSize="small" /> : <DarkMode fontSize="small" />}
              </IconButton>
            </Tooltip>

            <Tooltip title="Alerts & Notifications (Ctrl+A)">
              <IconButton
                onClick={() => guardedNavigate('/alerts')}
                aria-label="Alerts and Notifications"
                color={unreadCount > 0 ? 'primary' : 'default'}
              >
                <Badge badgeContent={unreadCount} color="error" max={99}>
                  <Notifications fontSize="small" />
                </Badge>
              </IconButton>
            </Tooltip>

            <Tooltip title="My Profile">
              <IconButton onClick={() => guardedNavigate('/profile')} aria-label="My Profile" sx={{ ml: 0.25 }}>
                <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 13.5, fontWeight: 700 }}>
                  {user?.name?.charAt(0).toUpperCase() ?? 'A'}
                </Avatar>
              </IconButton>
            </Tooltip>
          </Stack>
        </Toolbar>
      </AppBar>

      {/* Navigation Drawer */}
      <Box
        component="nav"
        className="no-print"
        sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
      >
        {!isDesktop ? (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
            }}
          >
            {drawerContent}
          </Drawer>
        ) : (
          <Drawer
            variant="permanent"
            open
            sx={{
              '& .MuiDrawer-paper': {
                boxSizing: 'border-box',
                width: drawerWidth,
                borderRight: `1px solid ${theme.palette.divider}`,
                transition: theme.transitions.create('width', {
                  easing: theme.transitions.easing.sharp,
                  duration: theme.transitions.duration.enteringScreen,
                }),
              },
            }}
          >
            {drawerContent}
          </Drawer>
        )}
      </Box>

      {/* Main Content */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { xs: '100%', md: `calc(100% - ${drawerWidth}px)` },
          pt: { xs: '72px', sm: '80px' },
          pb: { xs: '88px', md: 4 },
          px: { xs: 1.5, sm: 2.5, md: 3 },
          maxWidth: '100%',
          overflowX: 'hidden',
        }}
      >
        <Outlet />
      </Box>

      {/* Mobile Bottom Navigation */}
      {!isDesktop && (
        <Paper
          className="no-print safe-bottom"
          elevation={8}
          sx={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: (t) => t.zIndex.appBar,
            borderTop: `1px solid ${theme.palette.divider}`,
            bgcolor: alpha(theme.palette.background.paper, 0.96),
            backdropFilter: 'blur(10px)',
          }}
        >
          <BottomNavigation
            showLabels
            value={getBottomNavValue()}
            onChange={(_event, newValue) => {
              if (newValue === 'more') {
                setMobileOpen(true);
              } else {
                guardedNavigate(newValue);
              }
            }}
            sx={{ height: 62, bgcolor: 'transparent' }}
          >
            <BottomNavigationAction label="Home" value="/" icon={<DashboardIcon />} />
            <BottomNavigationAction label="Booking" value="/bookings" icon={<EventNote />} />
            <BottomNavigationAction
              label="Production"
              value="/production-invoices"
              icon={<Receipt />}
            />
            <BottomNavigationAction label="Billing" value="/invoices" icon={<History />} />
            <BottomNavigationAction label="More" value="more" icon={<MoreHoriz />} />
          </BottomNavigation>
        </Paper>
      )}
    </Box>
  );
};
