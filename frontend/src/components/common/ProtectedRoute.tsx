import React from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const ProtectedRoute: React.FC<{ permission?: string }> = ({ permission }) => {
  const { user, loading, hasPermission } = useAuth();

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1.5,
        }}
      >
        <CircularProgress />
        <Typography variant="body2" color="text.secondary">
          Loading HotelERP...
        </Typography>
      </Box>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (permission && !hasPermission(permission)) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" fontWeight={700} gutterBottom>
          Access Restricted
        </Typography>
        <Typography variant="body2" color="text.secondary">
          You do not have permission to access this module. Contact your Super Admin.
        </Typography>
      </Box>
    );
  }

  return <Outlet />;
};
