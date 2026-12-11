import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid2 as Grid,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { Edit, History, LockReset } from '@mui/icons-material';
import { apiClient } from '../api/client';
import { PageHeader } from '../components/common/PageComponents';
import { formatDateTime, formatINR } from '../utils/format';

interface AdminUserRow {
  id: number;
  name: string;
  username: string;
  email: string | null;
  mobile: string;
  isActive: boolean;
  lastLoginAt: string | null;
  role: { id: number; name: string; permissions: Array<{ permission: { id: number; code: string } }> };
  userPermissions: Array<{ permissionId: number; granted: boolean }>;
  _count: {
    advanceBookings: number;
    productionInvoices: number;
    finalInvoices: number;
  };
}

interface RoleItem {
  id: number;
  name: string;
  permissions: Array<{ permissionId: number }>;
}

interface PermissionItem {
  id: number;
  code: string;
  name: string;
  module: string;
}

export const AdminManagementPage: React.FC = () => {
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUserRow | null>(null);
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    mobile: '',
    password: '',
    roleId: '',
    isActive: true,
    permissionIds: [] as number[],
  });

  const [activityTarget, setActivityTarget] = useState<AdminUserRow | null>(null);
  const [activityData, setActivityData] = useState<any>(null);

  const loadAll = useCallback(async () => {
    try {
      const [aRes, rRes, pRes] = await Promise.all([
        apiClient.get<{ admins: AdminUserRow[] }>('/admins'),
        apiClient.get<{ roles: RoleItem[] }>('/admins/roles'),
        apiClient.get<{ permissions: PermissionItem[] }>('/admins/permissions'),
      ]);
      setAdmins(aRes.data.admins);
      setRoles(rRes.data.roles);
      setPermissions(pRes.data.permissions);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load admin users');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const computeEffectivePermIds = (admin: AdminUserRow): number[] => {
    const set = new Set<number>(admin.role.permissions.map((rp) => rp.permission.id));
    for (const up of admin.userPermissions) {
      if (up.granted) set.add(up.permissionId);
      else set.delete(up.permissionId);
    }
    return Array.from(set);
  };

  const openCreate = () => {
    setEditing(null);
    const defaultRole = roles.find((r) => r.name === 'BILLING_ADMIN') ?? roles[0];
    setForm({
      name: '',
      username: '',
      email: '',
      mobile: '',
      password: '',
      roleId: defaultRole ? String(defaultRole.id) : '',
      isActive: true,
      permissionIds: defaultRole ? defaultRole.permissions.map((p) => p.permissionId) : [],
    });
    setFormOpen(true);
  };

  const openEdit = (admin: AdminUserRow) => {
    setEditing(admin);
    setForm({
      name: admin.name,
      username: admin.username,
      email: admin.email || '',
      mobile: admin.mobile,
      password: '',
      roleId: String(admin.role.id),
      isActive: admin.isActive,
      permissionIds: computeEffectivePermIds(admin),
    });
    setFormOpen(true);
  };

  const handleRoleChange = (roleIdStr: string) => {
    const role = roles.find((r) => String(r.id) === roleIdStr);
    setForm((f) => ({
      ...f,
      roleId: roleIdStr,
      permissionIds: role ? role.permissions.map((p) => p.permissionId) : f.permissionIds,
    }));
  };

  const handleSave = async () => {
    setError(null);
    setSuccess(null);
    try {
      if (editing) {
        await apiClient.put(`/admins/${editing.id}`, {
          name: form.name,
          email: form.email || null,
          mobile: form.mobile,
          roleId: Number(form.roleId),
          isActive: form.isActive,
          permissionIds: form.permissionIds,
        });
        setSuccess('Admin updated successfully');
      } else {
        await apiClient.post('/admins', {
          name: form.name,
          username: form.username,
          email: form.email || null,
          mobile: form.mobile,
          password: form.password,
          roleId: Number(form.roleId),
          isActive: form.isActive,
          permissionIds: form.permissionIds,
        });
        setSuccess('Admin user created successfully');
      }
      setFormOpen(false);
      await loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save admin');
    }
  };

  const openActivity = async (admin: AdminUserRow) => {
    setActivityTarget(admin);
    try {
      const { data } = await apiClient.get(`/admins/${admin.id}/activity`);
      setActivityData(data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load activity');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Admin Management"
        subtitle="Multi-admin accounts, granular permissions & activity audit"
        actionLabel="Create Admin"
        onAction={openCreate}
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      <Grid container spacing={1.5}>
        {admins.map((a) => (
          <Grid key={a.id} size={{ xs: 12, md: 6 }}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={800}>
                      {a.name} (@{a.username})
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {a.mobile} {a.email ? `• ${a.email}` : ''}
                    </Typography>
                    <Typography variant="caption" color="primary.dark" fontWeight={700}>
                      Role: {a.role.name}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={a.isActive ? 'Active' : 'Inactive'}
                    color={a.isActive ? 'success' : 'default'}
                  />
                </Box>

                <Stack direction="row" spacing={1} flexWrap="wrap" mb={1.5}>
                  <Chip size="small" label={`Bookings: ${a._count.advanceBookings}`} />
                  <Chip size="small" label={`Prod Inv: ${a._count.productionInvoices}`} />
                  <Chip size="small" label={`Final Inv: ${a._count.finalInvoices}`} />
                </Stack>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Edit />}
                    onClick={() => openEdit(a)}
                  >
                    Edit & Permissions
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<History />}
                    onClick={() => openActivity(a)}
                  >
                    Activity
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="warning"
                    startIcon={<LockReset />}
                    onClick={async () => {
                      const pw = window.prompt(`New password for @${a.username} (min 8 chars):`);
                      if (!pw || pw.length < 8) return;
                      try {
                        await apiClient.post(`/admins/${a.id}/reset-password`, { newPassword: pw });
                        setSuccess(`Password reset for @${a.username}`);
                      } catch (err: any) {
                        setError(err?.response?.data?.message || 'Password reset failed');
                      }
                    }}
                  >
                    Reset Password
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Create/Edit Admin Dialog */}
      <Dialog open={formOpen} onClose={() => setFormOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle fontWeight={700}>
          {editing ? `Edit Admin (@${editing.username})` : 'Create New Admin'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              label="Full Name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            {!editing && (
              <TextField
                label="Username"
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              />
            )}
            <Stack direction="row" spacing={1.5}>
              <TextField
                label="Mobile Number"
                inputProps={{ inputMode: 'tel' }}
                value={form.mobile}
                onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
              />
              <TextField
                label="Email (Optional)"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </Stack>
            {!editing && (
              <TextField
                label="Password (min 8 characters)"
                type="password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            )}
            <TextField
              select
              label="Role"
              value={form.roleId}
              onChange={(e) => handleRoleChange(e.target.value)}
            >
              {roles.map((r) => (
                <MenuItem key={r.id} value={String(r.id)}>
                  {r.name}
                </MenuItem>
              ))}
            </TextField>

            <FormControlLabel
              control={
                <Switch
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
              }
              label="Account Active"
            />

            <Divider />
            <Typography variant="subtitle2" fontWeight={700}>
              Module Permissions
            </Typography>
            <Grid container spacing={0.5}>
              {permissions.map((perm) => {
                const checked = form.permissionIds.includes(perm.id);
                return (
                  <Grid key={perm.id} size={{ xs: 12, sm: 6 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={checked}
                          onChange={(e) => {
                            setForm((f) => ({
                              ...f,
                              permissionIds: e.target.checked
                                ? [...f.permissionIds, perm.id]
                                : f.permissionIds.filter((id) => id !== perm.id),
                            }));
                          }}
                        />
                      }
                      label={<Typography variant="body2">{perm.name}</Typography>}
                    />
                  </Grid>
                );
              })}
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}>
            Save Admin
          </Button>
        </DialogActions>
      </Dialog>

      {/* Activity Dialog */}
      <Dialog
        open={!!activityTarget}
        onClose={() => {
          setActivityTarget(null);
          setActivityData(null);
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle fontWeight={700}>
          Activity & Invoices — {activityTarget?.name}
        </DialogTitle>
        <DialogContent dividers>
          {activityData && (
            <Stack spacing={2}>
              <Typography variant="subtitle2" fontWeight={700}>
                Recent Production Invoices ({activityData.prodInvoices?.length ?? 0})
              </Typography>
              {activityData.prodInvoices?.map((p: any) => (
                <Box key={p.id} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2">
                    {p.invoiceNumber} • {p.customer?.name}
                  </Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {formatINR(p.grandTotal)}
                  </Typography>
                </Box>
              ))}
              <Divider />
              <Typography variant="subtitle2" fontWeight={700}>
                Recent Audit Logs
              </Typography>
              {activityData.logs?.slice(0, 15).map((l: any) => (
                <Box key={l.id} sx={{ py: 0.5, borderBottom: '1px solid #F1F5F9' }}>
                  <Typography variant="caption" fontWeight={700} display="block">
                    {l.action} ({l.entityType})
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatDateTime(l.createdAt)}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 1.5 }}>
          <Button
            onClick={() => {
              setActivityTarget(null);
              setActivityData(null);
            }}
            fullWidth
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
