import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import { DoneAll, NotificationsActive, OpenInNew } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import { NotificationAlert } from '../types';
import { useNotifications } from '../context/NotificationContext';
import { PageHeader } from '../components/common/PageComponents';
import { formatDateTime } from '../utils/format';

const ALERT_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'ONE_HOUR_REMINDER', label: '1-Hr Reminders' },
  { key: 'OVERDUE_BOOKING', label: 'Overdue' },
  { key: 'NEW_BOOKING', label: 'New Booking' },
  { key: 'BOOKING_CANCELLED', label: 'Cancelled' },
  { key: 'INVOICE_CREATED', label: 'Invoices' },
  { key: 'EXPENSE_ADDED', label: 'Expenses' },
];

export const AlertsPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshUnreadCount } = useNotifications();
  const [alerts, setAlerts] = useState<NotificationAlert[]>([]);
  const [typeFilter, setTypeFilter] = useState('ALL');

  const loadAlerts = useCallback(async () => {
    try {
      const { data } = await apiClient.get<{ notifications: NotificationAlert[] }>('/notifications', {
        params: { type: typeFilter },
      });
      setAlerts(data.notifications);
      await refreshUnreadCount();
    } catch {
      // ignore
    }
  }, [typeFilter, refreshUnreadCount]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const markRead = async (id: number) => {
    await apiClient.patch(`/notifications/${id}/read`);
    await loadAlerts();
  };

  const markAllRead = async () => {
    await apiClient.patch('/notifications/read-all');
    await loadAlerts();
  };

  const openRelated = async (a: NotificationAlert) => {
    if (!a.isRead) {
      await markRead(a.id);
    }
    if (a.relatedType === 'ADVANCE_BOOKING' && a.relatedId) {
      navigate(`/bookings?id=${a.relatedId}`);
    } else if (a.relatedType === 'PRODUCTION_INVOICE' && a.relatedId) {
      navigate(`/production-invoices?id=${a.relatedId}`);
    } else if (a.relatedType === 'FINAL_INVOICE' && a.relatedId) {
      navigate(`/final-invoices?id=${a.relatedId}`);
    } else if (a.relatedType === 'EXPENSE') {
      navigate('/expenses');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Alerts & Notifications"
        subtitle="Automatic 1-hour booking reminders, overdue alerts & audit updates"
        extra={
          <Button variant="outlined" startIcon={<DoneAll />} onClick={markAllRead}>
            Mark All Read
          </Button>
        }
      />

      <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', pb: 1, mb: 1.5 }}>
        {ALERT_FILTERS.map((f) => (
          <Chip
            key={f.key}
            label={f.label}
            color={typeFilter === f.key ? 'primary' : 'default'}
            onClick={() => setTypeFilter(f.key)}
          />
        ))}
      </Box>

      <Stack spacing={1.25}>
        {alerts.map((a) => (
          <Card
            key={a.id}
            sx={{
              bgcolor: a.isRead ? '#FFFFFF' : '#EFF6FF',
              borderColor: a.isRead ? '#E2E8F0' : '#3B82F6',
            }}
          >
            <CardContent sx={{ p: 1.75 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                <Stack direction="row" spacing={1.25} alignItems="flex-start">
                  <NotificationsActive
                    color={a.isRead ? 'disabled' : 'primary'}
                    sx={{ mt: 0.3 }}
                  />
                  <Box>
                    <Typography variant="subtitle2" fontWeight={800}>
                      {a.title}
                    </Typography>
                    <Typography variant="body2" mt={0.25}>
                      {a.message}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                      {formatDateTime(a.createdAt)} • {a.type.replace(/_/g, ' ')}
                    </Typography>
                  </Box>
                </Stack>
                {!a.isRead && <Chip size="small" label="Unread" color="warning" />}
              </Box>

              <Stack direction="row" spacing={1} mt={1.25}>
                {a.relatedId && (
                  <Button
                    size="small"
                    variant="contained"
                    endIcon={<OpenInNew />}
                    onClick={() => openRelated(a)}
                  >
                    View Details
                  </Button>
                )}
                {!a.isRead && (
                  <Button size="small" variant="outlined" onClick={() => markRead(a.id)}>
                    Mark Read
                  </Button>
                )}
              </Stack>
            </CardContent>
          </Card>
        ))}

        {alerts.length === 0 && (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 4 }}>
              <Typography color="text.secondary">No alerts found.</Typography>
            </CardContent>
          </Card>
        )}
      </Stack>
    </Box>
  );
};
