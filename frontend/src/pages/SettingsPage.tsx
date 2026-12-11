import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { DarkMode, InstallMobile, Keyboard, LightMode, Save } from '@mui/icons-material';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { useShortcuts } from '../context/ShortcutContext';
import { PageHeader } from '../components/common/PageComponents';

export const SettingsPage: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const { mode, toggleTheme } = useThemeMode();
  const { openHelp } = useShortcuts();
  const [form, setForm] = useState({
    restaurantName: '',
    tagline: '',
    phone: '',
    address: '',
    gstNumber: '',
    invoiceFooter: '',
    reminderMinutesBefore: '60',
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    apiClient
      .get('/settings')
      .then(({ data }) => {
        if (data.settings) {
          setForm({
            restaurantName: data.settings.restaurantName || '',
            tagline: data.settings.tagline || '',
            phone: data.settings.phone || '',
            address: data.settings.address || '',
            gstNumber: data.settings.gstNumber || '',
            invoiceFooter: data.settings.invoiceFooter || '',
            reminderMinutesBefore: String(data.settings.reminderMinutesBefore ?? 60),
          });
        }
      })
      .catch(() => {});

    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await apiClient.put('/settings', {
        ...form,
        reminderMinutesBefore: Number(form.reminderMinutesBefore || 60),
      });
      setMsg('Restaurant settings saved successfully');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Failed to save settings');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Settings"
        subtitle="Restaurant profile, invoice footer & booking alert lead time"
      />

      {msg && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg(null)}>
          {msg}
        </Alert>
      )}
      {err && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr(null)}>
          {err}
        </Alert>
      )}

      <Stack spacing={2} maxWidth={640}>
        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={700} mb={1}>
              Appearance &amp; Productivity
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={1.5}>
              Switch between Light and Dark mode, or view global keyboard shortcuts.
            </Typography>
            <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
              <Button
                variant="outlined"
                startIcon={mode === 'dark' ? <LightMode /> : <DarkMode />}
                onClick={toggleTheme}
              >
                {mode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              </Button>
              <Button variant="outlined" startIcon={<Keyboard />} onClick={openHelp}>
                Keyboard Shortcuts (?)
              </Button>
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="subtitle1" fontWeight={700} mb={1}>
              Mobile App (PWA)
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={1.5}>
              Install HotelERP on your Android or iPhone home screen for one-tap mobile access.
            </Typography>
            {installPrompt ? (
              <Button
                variant="contained"
                startIcon={<InstallMobile />}
                onClick={async () => {
                  installPrompt.prompt();
                  await installPrompt.userChoice;
                  setInstallPrompt(null);
                }}
              >
                Install HotelERP App
              </Button>
            ) : (
              <Typography variant="caption" color="text.secondary">
                Tip: In Chrome or Safari mobile browser menu, tap &ldquo;Add to Home Screen&rdquo; to install.
              </Typography>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <form onSubmit={handleSave}>
              <Stack spacing={2}>
                <TextField
                  label="Restaurant Name"
                  value={form.restaurantName}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setForm((f) => ({ ...f, restaurantName: e.target.value }))}
                />
                <TextField
                  label="Tagline"
                  value={form.tagline}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                />
                <TextField
                  label="Phone Number"
                  value={form.phone}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
                <TextField
                  label="Address"
                  value={form.address}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                />
                <TextField
                  label="GST Number (Optional)"
                  value={form.gstNumber}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setForm((f) => ({ ...f, gstNumber: e.target.value }))}
                />
                <TextField
                  label="Invoice Footer Message"
                  value={form.invoiceFooter}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setForm((f) => ({ ...f, invoiceFooter: e.target.value }))}
                />
                <TextField
                  label="Booking Reminder Lead Time (Minutes)"
                  type="number"
                  inputProps={{ inputMode: 'numeric', min: 15, max: 240 }}
                  value={form.reminderMinutesBefore}
                  disabled={!isSuperAdmin}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, reminderMinutesBefore: e.target.value }))
                  }
                />
                {isSuperAdmin && (
                  <Button type="submit" variant="contained" size="large" startIcon={<Save />}>
                    Save Settings
                  </Button>
                )}
              </Stack>
            </form>
          </CardContent>
        </Card>
      </Stack>
    </Box>
  );
};
