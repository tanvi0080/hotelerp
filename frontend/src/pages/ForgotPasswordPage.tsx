import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Link,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { LockReset } from '@mui/icons-material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState(0);
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!identifier.trim()) {
      setError('Enter your registered email or mobile number');
      return;
    }
    setLoading(true);
    try {
      const { data } = await apiClient.post('/auth/forgot-password/request-otp', {
        identifier: identifier.trim(),
      });
      setInfo(data.message || 'If your account exists, an OTP has been sent.');
      setActiveStep(1);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit OTP');
      return;
    }
    setLoading(true);
    try {
      const { data } = await apiClient.post<{ resetToken: string }>('/auth/forgot-password/verify-otp', {
        identifier: identifier.trim(),
        otp: otp.trim(),
      });
      setResetToken(data.resetToken);
      setActiveStep(2);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/auth/forgot-password/reset', {
        resetToken,
        newPassword,
      });
      navigate('/login', { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
        bgcolor: 'background.default',
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 440 }}>
        <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Stack spacing={2.5}>
            <Box sx={{ textAlign: 'center' }}>
              <LockReset color="primary" sx={{ fontSize: 44 }} />
              <Typography variant="h5" fontWeight={800}>
                Reset Password
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Verify via 6-digit OTP
              </Typography>
            </Box>

            <Stepper activeStep={activeStep} alternativeLabel>
              <Step><StepLabel>Request OTP</StepLabel></Step>
              <Step><StepLabel>Verify OTP</StepLabel></Step>
              <Step><StepLabel>New Password</StepLabel></Step>
            </Stepper>

            {error && <Alert severity="error">{error}</Alert>}
            {info && <Alert severity="info">{info}</Alert>}

            {activeStep === 0 && (
              <form onSubmit={handleRequestOtp}>
                <Stack spacing={2}>
                  <TextField
                    label="Registered Mobile or Email"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 9876543210 or admin@hotel.com"
                  />
                  <Button type="submit" variant="contained" size="large" disabled={loading}>
                    {loading ? 'Sending...' : 'Send OTP'}
                  </Button>
                </Stack>
              </form>
            )}

            {activeStep === 1 && (
              <form onSubmit={handleVerifyOtp}>
                <Stack spacing={2}>
                  <TextField
                    label="6-Digit OTP"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    inputProps={{ inputMode: 'numeric', maxLength: 6 }}
                  />
                  <Button type="submit" variant="contained" size="large" disabled={loading}>
                    {loading ? 'Verifying...' : 'Verify OTP'}
                  </Button>
                  <Button variant="text" onClick={() => setActiveStep(0)}>
                    Change Email / Mobile
                  </Button>
                </Stack>
              </form>
            )}

            {activeStep === 2 && (
              <form onSubmit={handleResetPassword}>
                <Stack spacing={2}>
                  <TextField
                    label="New Password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <TextField
                    label="Confirm New Password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <Button type="submit" variant="contained" size="large" disabled={loading}>
                    {loading ? 'Updating...' : 'Update Password'}
                  </Button>
                </Stack>
              </form>
            )}

            <Box sx={{ textAlign: 'center' }}>
              <Link component={RouterLink} to="/login" underline="hover" fontWeight={600}>
                Back to Login
              </Link>
            </Box>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};
