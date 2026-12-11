import React, { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid2 as Grid,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { LockReset, PhotoCamera } from '@mui/icons-material';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/common/PageComponents';
import { formatDate, formatINR, getStatusChipColor } from '../utils/format';

export const ProfilePage: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [recentInvoices, setRecentInvoices] = useState<any[]>([]);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [profileFile, setProfileFile] = useState<File | null>(null);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email || '');
      setMobile(user.mobile);
    }
  }, [user]);

  useEffect(() => {
    apiClient
      .get('/admins/my-stats')
      .then(({ data }) => {
        setStats(data.stats);
        setRecentInvoices(data.recentInvoices || []);
      })
      .catch(() => {});
  }, []);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append('name', name);
      fd.append('email', email);
      fd.append('mobile', mobile);
      if (profileFile) fd.append('profileImage', profileFile);
      await apiClient.put('/admins/my-profile', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await refreshProfile();
      setMsg('Profile updated successfully');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Failed to update profile');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    if (newPassword !== confirmPassword) {
      setErr('New password and confirmation do not match');
      return;
    }
    try {
      await apiClient.put('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordOpen(false);
      setMsg('Password changed successfully');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Failed to change password');
    }
  };

  return (
    <Box>
      <PageHeader title="My Profile" subtitle="Account details, billing performance & security" />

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

      <Grid container spacing={2} alignItems="stretch">
        <Grid size={{ xs: 12, md: 5 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Stack direction="row" spacing={2} alignItems="center" mb={2}>
                <Avatar
                  src={user?.profileImage || undefined}
                  sx={{ width: 64, height: 64, bgcolor: 'primary.main', fontSize: 24 }}
                >
                  {user?.name?.charAt(0).toUpperCase()}
                </Avatar>
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    {user?.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    @{user?.username} • {user?.role?.name}
                  </Typography>
                  <Chip
                    size="small"
                    label={user?.isActive ? 'Active' : 'Inactive'}
                    color={user?.isActive ? 'success' : 'default'}
                    sx={{ mt: 0.5 }}
                  />
                </Box>
              </Stack>

              <Typography variant="caption" color="text.secondary" display="block" mb={2}>
                Member Since: {formatDate(user?.createdAt)}
              </Typography>

              <form onSubmit={handleProfileSave}>
                <Stack spacing={1.75}>
                  <TextField
                    label="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <TextField
                    label="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <TextField
                    label="Mobile Number"
                    inputProps={{ inputMode: 'tel' }}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                  <Button variant="outlined" component="label" startIcon={<PhotoCamera />}>
                    {profileFile ? profileFile.name : 'Upload Profile Photo'}
                    <input
                      type="file"
                      hidden
                      accept="image/*"
                      onChange={(e) => setProfileFile(e.target.files?.[0] ?? null)}
                    />
                  </Button>
                  <Button type="submit" variant="contained" size="large">
                    Save Profile
                  </Button>
                </Stack>
              </form>

              <Divider sx={{ my: 2 }} />
              <Box sx={{ textAlign: 'center' }}>
                <Link
                  component="button"
                  type="button"
                  underline="hover"
                  onClick={() => setPasswordOpen(true)}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.75,
                    fontWeight: 700,
                    fontSize: '0.92rem',
                  }}
                >
                  <LockReset fontSize="small" />
                  Change Password
                </Link>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 7 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
                My Billing Details
              </Typography>
              {stats && (
                <Grid container spacing={1.5} mb={2}>
                  <Grid size={6}>
                    <Box sx={{ p: 1.5, bgcolor: '#F8FAFC', borderRadius: 2 }}>
                      <Typography variant="caption" color="text.secondary">
                        Total Bills Created
                      </Typography>
                      <Typography variant="h6" fontWeight={800}>
                        {stats.totalInvoicesCreated}
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid size={6}>
                    <Box sx={{ p: 1.5, bgcolor: '#F8FAFC', borderRadius: 2 }}>
                      <Typography variant="caption" color="text.secondary">
                        Today&apos;s / Monthly Bills
                      </Typography>
                      <Typography variant="h6" fontWeight={800}>
                        {stats.todayInvoices} / {stats.monthlyInvoices}
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid size={6}>
                    <Box sx={{ p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2 }}>
                      <Typography variant="caption" color="text.secondary">
                        Total Billing Amount
                      </Typography>
                      <Typography variant="h6" fontWeight={800} color="primary.dark">
                        {formatINR(stats.totalInvoiceAmount)}
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid size={6}>
                    <Box sx={{ p: 1.5, bgcolor: '#F0F9FF', borderRadius: 2 }}>
                      <Typography variant="caption" color="text.secondary">
                        Payment Collection
                      </Typography>
                      <Typography variant="h6" fontWeight={800} color="success.dark">
                        {formatINR(stats.paymentCollection)}
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              )}

              <Divider sx={{ my: 1.5 }} />
              <Typography variant="subtitle2" fontWeight={700} mb={1}>
                Recent Billing History
              </Typography>
              <Stack spacing={1}>
                {recentInvoices.map((inv) => (
                  <Box
                    key={`${inv.type}-${inv.id}`}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      p: 1.25,
                      bgcolor: '#F8FAFC',
                      borderRadius: 2,
                    }}
                  >
                    <Box>
                      <Typography variant="body2" fontWeight={700}>
                        {inv.invoiceNumber}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {inv.customerName} • {formatDate(inv.createdAt)}
                      </Typography>
                    </Box>
                    <Box textAlign="right">
                      <Typography variant="body2" fontWeight={700}>
                        {formatINR(inv.amount)}
                      </Typography>
                      <Chip size="small" label={inv.status} color={getStatusChipColor(inv.status)} />
                    </Box>
                  </Box>
                ))}
                {recentInvoices.length === 0 && (
                  <Typography variant="body2" color="text.secondary" py={2} textAlign="center">
                    No billing history yet.
                  </Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={passwordOpen} onClose={() => setPasswordOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={800}>Change Password</DialogTitle>
        <form onSubmit={handlePasswordChange}>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              <TextField
                label="Current Password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <TextField
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <TextField
                label="Confirm New Password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setPasswordOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained">
              Update Password
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};
