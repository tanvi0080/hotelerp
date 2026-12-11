import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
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
  FormControlLabel,
  Grid2 as Grid,
  InputAdornment,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  Add,
  CheckCircle,
  Edit,
  Payment,
  PersonAdd,
  Print,
  Search,
  Visibility,
} from '@mui/icons-material';
import jsPDF from 'jspdf';
import { apiClient } from '../api/client';
import { PaymentMethod, SalaryType, Worker, WorkerSalary, WorkerUpad } from '../types';
import { PageHeader } from '../components/common/PageComponents';
import { useNewActionShortcut } from '../context/ShortcutContext';
import { PaymentRecordDialog } from '../components/invoices/PaymentRecordDialog';
import { formatDate, formatINR, getStatusChipColor, todayISO } from '../utils/format';

const DEPARTMENTS = ['Chef', 'Waiter', 'Owner'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SALARY_TYPE_LABELS: Record<SalaryType, string> = {
  MONTHLY: 'Monthly',
  DAILY: 'Daily',
  HOURLY: 'Hourly',
  PER_SHIFT: 'Per Shift',
};

export const WorkerManagementPage: React.FC = () => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));

  const [mainTab, setMainTab] = useState<'workers' | 'salaries' | 'upad'>('workers');
  useNewActionShortcut(() => {
    if (mainTab === 'workers') openAddWorker();
    else if (mainTab === 'salaries' && workers.length > 0) openAddSalary();
    else if (mainTab === 'upad' && workers.length > 0) openAddUpad();
  });
  const [summary, setSummary] = useState({
    totalWorkers: 0,
    activeWorkers: 0,
    inactiveWorkers: 0,
    currentMonthTotalSalary: 0,
    pendingSalary: 0,
    totalSalaryPaid: 0,
  });

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [salariesList, setSalariesList] = useState<WorkerSalary[]>([]);
  const [upadsList, setUpadsList] = useState<WorkerUpad[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Worker Form Dialog
  const [workerDialogOpen, setWorkerDialogOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [workerForm, setWorkerForm] = useState({
    name: '',
    mobile: '',
    address: '',
    joiningDate: todayISO(),
    department: 'Chef',
    salaryType: 'MONTHLY' as SalaryType,
    baseRate: '',
    bankDetails: '',
    isActive: true,
    notes: '',
  });
  const [savingWorker, setSavingWorker] = useState(false);

  // Salary Form Dialog
  const [salaryDialogOpen, setSalaryDialogOpen] = useState(false);
  const [editingSalary, setEditingSalary] = useState<WorkerSalary | null>(null);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const now = new Date();
  const [salaryForm, setSalaryForm] = useState({
    salaryMonth: String(now.getMonth() + 1),
    salaryYear: String(now.getFullYear()),
    workingDays: '30',
    presentDays: '30',
    absentDays: '0',
    bonus: '0',
    upadDeduction: '0',
    otherDeductions: '0',
    paidAmount: '0',
    paymentDate: todayISO(),
    paymentMode: 'CASH' as PaymentMethod,
    remarks: '',
  });
  const [pendingUpadsForSalary, setPendingUpadsForSalary] = useState<WorkerUpad[]>([]);
  const [savingSalary, setSavingSalary] = useState(false);

  // Upad Form Dialog
  const [upadDialogOpen, setUpadDialogOpen] = useState(false);
  const [upadWorker, setUpadWorker] = useState<Worker | null>(null);
  const [upadForm, setUpadForm] = useState({
    amount: '',
    upadDate: todayISO(),
    paymentMode: 'CASH' as PaymentMethod,
    notes: '',
  });
  const [savingUpad, setSavingUpad] = useState(false);

  // Worker Profile Dialog
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileData, setProfileData] = useState<{
    worker: Worker;
    attendanceSummary: {
      recordsCount: number;
      totalPresentDays: number;
      totalAbsentDays: number;
    };
    advanceSummary: {
      totalAdvanceDeducted: number;
      pendingUpad: number;
      totalPaid: number;
      totalPending: number;
    };
  } | null>(null);

  const [paySalaryTarget, setPaySalaryTarget] = useState<WorkerSalary | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [sumRes, wRes, sRes, uRes] = await Promise.all([
        apiClient.get('/workers/summary'),
        apiClient.get<{ workers: Worker[] }>('/workers', {
          params: {
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(deptFilter !== 'ALL' ? { department: deptFilter } : {}),
            ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          },
        }),
        apiClient.get<{ salaries: WorkerSalary[] }>('/workers/salaries/list'),
        apiClient.get<{ upads: WorkerUpad[] }>('/workers/upad/list'),
      ]);
      setSummary(sumRes.data.summary);
      setWorkers(wRes.data.workers);
      setSalariesList(sRes.data.salaries);
      setUpadsList(uRes.data.upads);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load worker management data');
    }
  }, [search, deptFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(loadAll, 200);
    return () => clearTimeout(t);
  }, [loadAll]);

  const openAddWorker = () => {
    setEditingWorker(null);
    setWorkerForm({
      name: '',
      mobile: '',
      address: '',
      joiningDate: todayISO(),
      department: 'Chef',
      salaryType: 'MONTHLY',
      baseRate: '',
      bankDetails: '',
      isActive: true,
      notes: '',
    });
    setWorkerDialogOpen(true);
  };

  const openEditWorker = (w: Worker) => {
    setEditingWorker(w);
    setWorkerForm({
      name: w.name,
      mobile: w.mobile,
      address: w.address || '',
      joiningDate: w.joiningDate.slice(0, 10),
      department: w.department,
      salaryType: w.salaryType,
      baseRate: String(w.baseRate),
      bankDetails: w.bankDetails || '',
      isActive: w.isActive,
      notes: w.notes || '',
    });
    setWorkerDialogOpen(true);
  };

  const handleSaveWorker = async () => {
    setError(null);
    setSuccess(null);
    if (!workerForm.name.trim() || !workerForm.mobile.trim()) {
      setError('Worker name and mobile number are required');
      return;
    }
    setSavingWorker(true);
    try {
      const payload = {
        ...workerForm,
        baseRate: Number(workerForm.baseRate || 0),
      };
      if (editingWorker) {
        await apiClient.put(`/workers/${editingWorker.id}`, payload);
        setSuccess('Worker updated successfully');
      } else {
        const { data } = await apiClient.post('/workers', payload);
        setSuccess(`Worker ${data.worker.workerCode} (${data.worker.name}) added!`);
      }
      setWorkerDialogOpen(false);
      await loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save worker');
    } finally {
      setSavingWorker(false);
    }
  };

  const fetchPendingUpadForWorker = useCallback(async (workerId: number) => {
    try {
      const { data } = await apiClient.get<{ pendingUpadTotal: number; upads: WorkerUpad[] }>(
        `/workers/${workerId}/pending-upad`
      );
      setPendingUpadsForSalary(data.upads);
      setSalaryForm((f) => ({ ...f, upadDeduction: String(data.pendingUpadTotal) }));
    } catch {
      setPendingUpadsForSalary([]);
    }
  }, []);

  const openAddUpad = (worker?: Worker) => {
    const target = worker ?? workers.find((w) => w.isActive) ?? workers[0] ?? null;
    setUpadWorker(target);
    setUpadForm({
      amount: '',
      upadDate: todayISO(),
      paymentMode: 'CASH',
      notes: '',
    });
    setUpadDialogOpen(true);
  };

  const handleSaveUpad = async () => {
    if (!upadWorker) {
      setError('Please select a worker');
      return;
    }
    const amt = Number(upadForm.amount);
    if (!amt || amt <= 0) {
      setError('Enter a valid Upad amount');
      return;
    }
    setSavingUpad(true);
    setError(null);
    try {
      await apiClient.post('/workers/upad', {
        workerId: upadWorker.id,
        amount: amt,
        upadDate: upadForm.upadDate,
        paymentMode: upadForm.paymentMode,
        notes: upadForm.notes.trim() || null,
      });
      setSuccess(`Upad of ${formatINR(amt)} recorded for ${upadWorker.name}`);
      setUpadDialogOpen(false);
      await loadAll();
      if (profileOpen && profileData?.worker.id === upadWorker.id) {
        await openWorkerProfile(upadWorker.id);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to record Upad');
    } finally {
      setSavingUpad(false);
    }
  };

  const openAddSalary = (worker?: Worker) => {
    setEditingSalary(null);
    const target = worker ?? workers.find((w) => w.isActive) ?? workers[0] ?? null;
    setSelectedWorker(target);
    setSalaryForm({
      salaryMonth: String(new Date().getMonth() + 1),
      salaryYear: String(new Date().getFullYear()),
      workingDays: '30',
      presentDays: target?.salaryType === 'MONTHLY' ? '30' : '1',
      absentDays: '0',
      bonus: '0',
      upadDeduction: '0',
      otherDeductions: '0',
      paidAmount: '0',
      paymentDate: todayISO(),
      paymentMode: 'CASH',
      remarks: '',
    });
    setPendingUpadsForSalary([]);
    if (target) {
      fetchPendingUpadForWorker(target.id);
    }
    setSalaryDialogOpen(true);
  };

  const openEditSalary = (sal: WorkerSalary, workerObj?: Worker) => {
    setEditingSalary(sal);
    setSelectedWorker(workerObj ?? workers.find((w) => w.id === sal.workerId) ?? null);
    setSalaryForm({
      salaryMonth: String(sal.salaryMonth),
      salaryYear: String(sal.salaryYear),
      workingDays: String(sal.workingDays),
      presentDays: String(sal.presentDays),
      absentDays: String(sal.absentDays),
      bonus: String(sal.bonus),
      upadDeduction: String(sal.advanceDeduction),
      otherDeductions: String(sal.otherDeductions),
      paidAmount: String(sal.paidAmount),
      paymentDate: sal.paymentDate ? sal.paymentDate.slice(0, 10) : todayISO(),
      paymentMode: sal.paymentMode,
      remarks: sal.remarks || '',
    });
    setPendingUpadsForSalary([]);
    setSalaryDialogOpen(true);
  };

  const salaryPreview = useMemo(() => {
    if (!selectedWorker) {
      return { basicSalary: 0, grossSalary: 0, netSalary: 0, remainingAmount: 0 };
    }
    const rate = Number(selectedWorker.baseRate);
    const wDays = Number(salaryForm.workingDays || 30);
    const pDays = Number(salaryForm.presentDays || 0);
    let basic = rate;
    if (selectedWorker.salaryType === 'MONTHLY') {
      basic = wDays > 0 && pDays < wDays ? (rate / wDays) * pDays : rate;
    } else {
      basic = rate * pDays;
    }
    basic = Number(basic.toFixed(2));
    const gross = Number((basic + Number(salaryForm.bonus || 0)).toFixed(2));
    const net = Number(
      Math.max(
        0,
        gross - Number(salaryForm.upadDeduction || 0) - Number(salaryForm.otherDeductions || 0)
      ).toFixed(2)
    );
    const rem = Number(Math.max(0, net - Number(salaryForm.paidAmount || 0)).toFixed(2));
    return { basicSalary: basic, grossSalary: gross, netSalary: net, remainingAmount: rem };
  }, [selectedWorker, salaryForm]);

  const handleSaveSalary = async (saveAsDraft: boolean) => {
    if (!selectedWorker) {
      setError('Please select a worker');
      return;
    }
    setError(null);
    setSuccess(null);
    setSavingSalary(true);
    try {
      const payload = {
        workerId: selectedWorker.id,
        salaryMonth: Number(salaryForm.salaryMonth),
        salaryYear: Number(salaryForm.salaryYear),
        workingDays: Number(salaryForm.workingDays || 30),
        presentDays: Number(salaryForm.presentDays || 0),
        absentDays: Number(salaryForm.absentDays || 0),
        bonus: Number(salaryForm.bonus || 0),
        upadDeduction: Number(salaryForm.upadDeduction || 0),
        otherDeductions: Number(salaryForm.otherDeductions || 0),
        paidAmount: saveAsDraft ? 0 : Number(salaryForm.paidAmount || 0),
        paymentDate: salaryForm.paymentDate || null,
        paymentMode: salaryForm.paymentMode,
        remarks: salaryForm.remarks.trim() || null,
        saveAsDraft,
      };

      if (editingSalary) {
        await apiClient.put(`/workers/salaries/${editingSalary.id}`, payload);
        setSuccess(saveAsDraft ? 'Salary saved as Draft' : 'Salary record updated!');
      } else {
        await apiClient.post('/workers/salaries', payload);
        setSuccess(
          saveAsDraft
            ? `Salary saved as Draft for ${selectedWorker.name}!`
            : `Salary generated for ${selectedWorker.name}!`
        );
      }
      setSalaryDialogOpen(false);
      await loadAll();
      if (profileOpen && profileData?.worker.id === selectedWorker.id) {
        await openWorkerProfile(selectedWorker.id);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save salary record');
    } finally {
      setSavingSalary(false);
    }
  };

  const handleConvertDraftToPaid = async (sal: WorkerSalary) => {
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post(`/workers/salaries/${sal.id}/convert-to-paid`, {
        paymentMethod: sal.paymentMode,
        paymentDate: todayISO(),
      });
      setSuccess('Draft salary converted to Paid!');
      await loadAll();
      if (profileOpen && profileData) {
        await openWorkerProfile(profileData.worker.id);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to convert draft salary');
    }
  };

  const openWorkerProfile = async (id: number) => {
    try {
      const { data } = await apiClient.get(`/workers/${id}`);
      setProfileData(data);
      setProfileOpen(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load worker profile');
    }
  };

  const printSalarySlip = (sal: WorkerSalary, workerObj: Worker) => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('HotelERP — Salary Slip', 14, 20);
    doc.setFontSize(11);
    doc.text(`Period: ${MONTHS[sal.salaryMonth - 1]} ${sal.salaryYear}`, 14, 30);
    doc.text(`Worker: ${workerObj.name} (${workerObj.workerCode})`, 14, 38);
    doc.text(`Department: ${workerObj.department}`, 14, 45);
    doc.text(
      `Salary Type: ${SALARY_TYPE_LABELS[sal.salaryType]} | Rate: Rs. ${Number(sal.baseRate).toFixed(2)}`,
      14,
      52
    );

    doc.line(14, 58, 196, 58);
    doc.text(`Payable Basic Salary: Rs. ${Number(sal.basicSalary).toFixed(2)}`, 14, 68);
    doc.text(`Bonus / Incentive: Rs. ${Number(sal.bonus).toFixed(2)}`, 14, 76);
    doc.setFontSize(12);
    doc.text(`Gross Salary: Rs. ${Number(sal.grossSalary).toFixed(2)}`, 14, 86);
    doc.setFontSize(11);
    doc.text(`Deductions: -Rs. ${Number(sal.otherDeductions).toFixed(2)}`, 14, 96);
    doc.line(14, 102, 196, 102);
    doc.setFontSize(13);
    doc.text(`Net Salary: Rs. ${Number(sal.netSalary).toFixed(2)}`, 14, 112);
    doc.setFontSize(11);
    doc.text(`Paid Amount: Rs. ${Number(sal.paidAmount).toFixed(2)} (${sal.paymentMode})`, 14, 122);
    doc.text(`Remaining Balance: Rs. ${Number(sal.remainingAmount).toFixed(2)}`, 14, 130);
    doc.text(`Status: ${sal.paymentStatus}`, 14, 138);
    doc.save(`salary-slip-${workerObj.workerCode}-${sal.salaryYear}-${sal.salaryMonth}.pdf`);
  };

  return (
    <Box>
      <PageHeader
        title="Worker Management"
        subtitle="Unified worker profiles, attendance & salary payroll"
        extra={
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              startIcon={<PersonAdd />}
              onClick={openAddWorker}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Add Worker
            </Button>
            <Button
              variant="outlined"
              color="secondary"
              startIcon={<Payment />}
              onClick={() => openAddUpad()}
              disabled={workers.length === 0}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Add Upad
            </Button>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => openAddSalary()}
              disabled={workers.length === 0}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Add Salary
            </Button>
          </Stack>
        }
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

      {/* Dashboard Summary */}
      <Grid container spacing={1.25} mb={2}>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card sx={{ bgcolor: '#EFF6FF' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Total Workers
              </Typography>
              <Typography variant="h6" fontWeight={800} color="primary.dark">
                {summary.totalWorkers}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Active Workers
              </Typography>
              <Typography variant="h6" fontWeight={800} color="success.dark">
                {summary.activeWorkers}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Inactive
              </Typography>
              <Typography variant="h6" fontWeight={800} color="text.secondary">
                {summary.inactiveWorkers}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card sx={{ bgcolor: '#F0F9FF' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                This Month Salary
              </Typography>
              <Typography variant="h6" fontWeight={800} color="secondary.dark">
                {formatINR(summary.currentMonthTotalSalary)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Pending Salary
              </Typography>
              <Typography variant="h6" fontWeight={800} color="error.main">
                {formatINR(summary.pendingSalary)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 6, sm: 4, md: 2 }}>
          <Card>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Total Paid
              </Typography>
              <Typography variant="h6" fontWeight={800} color="success.dark">
                {formatINR(summary.totalSalaryPaid)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Tabs value={mainTab} onChange={(_e, v) => setMainTab(v)} sx={{ mb: 2 }}>
        <Tab label={`Workers (${workers.length})`} value="workers" />
        <Tab label={`Salary Records (${salariesList.length})`} value="salaries" />
        <Tab label={`Upad (Advance) (${upadsList.length})`} value="upad" />
      </Tabs>

      {mainTab === 'workers' && (
        <Stack spacing={1.5}>
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 12, sm: 5 }}>
              <TextField
                placeholder="Search worker ID, name, mobile..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <TextField
                select
                label="Department"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
              >
                <MenuItem value="ALL">All Departments</MenuItem>
                {DEPARTMENTS.map((d) => (
                  <MenuItem key={d} value={d}>
                    {d}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6, sm: 3 }}>
              <TextField
                select
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
              >
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </TextField>
            </Grid>
          </Grid>

          {!isDesktop ? (
            <Stack spacing={1.25}>
              {workers.map((w) => (
                <Card key={w.id}>
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Box onClick={() => openWorkerProfile(w.id)} sx={{ cursor: 'pointer' }}>
                        <Typography variant="subtitle1" fontWeight={800}>
                          {w.name}
                        </Typography>
                        <Typography variant="caption" color="primary.dark" fontWeight={700}>
                          {w.workerCode} • {w.department}
                        </Typography>
                        <Typography variant="caption" display="block" color="text.secondary">
                          {w.mobile} • Joined {formatDate(w.joiningDate)}
                        </Typography>
                      </Box>
                      <FormControlLabel
                        control={
                          <Switch
                            size="small"
                            color="success"
                            checked={w.isActive}
                            onChange={async () => {
                              await apiClient.patch(`/workers/${w.id}/toggle`);
                              await loadAll();
                            }}
                          />
                        }
                        label={
                          <Typography variant="caption" fontWeight={700}>
                            {w.isActive ? 'On (Active)' : 'Off (Inactive)'}
                          </Typography>
                        }
                      />
                    </Box>

                    <Box sx={{ p: 1, bgcolor: '#F8FAFC', borderRadius: 2, mb: 1.5 }}>
                      <Typography variant="body2" fontWeight={700}>
                        {SALARY_TYPE_LABELS[w.salaryType]}: {formatINR(w.baseRate)}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Visibility />}
                        onClick={() => openWorkerProfile(w.id)}
                      >
                        View
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Edit />}
                        onClick={() => openEditWorker(w)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<Add />}
                        onClick={() => openAddSalary(w)}
                      >
                        Add Salary
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          ) : (
            <Card>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Worker ID</TableCell>
                      <TableCell>Worker Name</TableCell>
                      <TableCell>Mobile</TableCell>
                      <TableCell>Department</TableCell>
                      <TableCell>Salary Type</TableCell>
                      <TableCell align="right">Basic / Rate</TableCell>
                      <TableCell>Joining Date</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {workers.map((w) => (
                      <TableRow key={w.id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>{w.workerCode}</TableCell>
                        <TableCell
                          sx={{ fontWeight: 700, cursor: 'pointer', color: 'primary.dark' }}
                          onClick={() => openWorkerProfile(w.id)}
                        >
                          {w.name}
                        </TableCell>
                        <TableCell>{w.mobile}</TableCell>
                        <TableCell>{w.department}</TableCell>
                        <TableCell>{SALARY_TYPE_LABELS[w.salaryType]}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>
                          {formatINR(w.baseRate)}
                        </TableCell>
                        <TableCell>{formatDate(w.joiningDate)}</TableCell>
                        <TableCell>
                          <FormControlLabel
                            control={
                              <Switch
                                size="small"
                                color="success"
                                checked={w.isActive}
                                onChange={async () => {
                                  await apiClient.patch(`/workers/${w.id}/toggle`);
                                  await loadAll();
                                }}
                              />
                            }
                            label={
                              <Typography variant="caption" fontWeight={700}>
                                {w.isActive ? 'On' : 'Off'}
                              </Typography>
                            }
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                            <Button size="small" onClick={() => openWorkerProfile(w.id)}>
                              View
                            </Button>
                            <Button size="small" onClick={() => openEditWorker(w)}>
                              Edit
                            </Button>
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => openAddSalary(w)}
                            >
                              Add Salary
                            </Button>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Card>
          )}
        </Stack>
      )}

      {mainTab === 'salaries' && (
        <Grid container spacing={1.5}>
          {salariesList.map((sal) => (
            <Grid key={sal.id} size={{ xs: 12, md: 6 }}>
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Box>
                      <Typography variant="subtitle1" fontWeight={800}>
                        {sal.worker?.name} ({sal.worker?.workerCode})
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {MONTHS[sal.salaryMonth - 1]} {sal.salaryYear} • {sal.worker?.department} •{' '}
                        {SALARY_TYPE_LABELS[sal.salaryType]}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      label={sal.paymentStatus.replace('_', ' ')}
                      color={getStatusChipColor(sal.paymentStatus)}
                    />
                  </Box>

                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    sx={{ p: 1, bgcolor: '#F8FAFC', borderRadius: 2, mb: 1.5 }}
                  >
                    <Typography variant="caption">
                      Net: <strong>{formatINR(sal.netSalary)}</strong>
                    </Typography>
                    <Typography variant="caption" color="success.dark">
                      Paid: <strong>{formatINR(sal.paidAmount)}</strong>
                    </Typography>
                    <Typography variant="caption" color="error.main">
                      Pending: <strong>{formatINR(sal.remainingAmount)}</strong>
                    </Typography>
                  </Stack>

                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {sal.paymentStatus !== 'PAID' && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Edit />}
                        onClick={() => openEditSalary(sal)}
                      >
                        Edit
                      </Button>
                    )}
                    {sal.paymentStatus === 'DRAFT' && (
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        startIcon={<CheckCircle />}
                        onClick={() => handleConvertDraftToPaid(sal)}
                      >
                        Convert to Paid
                      </Button>
                    )}
                    {sal.paymentStatus !== 'DRAFT' && Number(sal.remainingAmount) > 0 && (
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        startIcon={<Payment />}
                        onClick={() => setPaySalaryTarget(sal)}
                      >
                        Pay Balance
                      </Button>
                    )}
                    {sal.worker && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Print />}
                        onClick={() => {
                          const wObj = workers.find((w) => w.id === sal.workerId);
                          if (wObj) printSalarySlip(sal, wObj);
                        }}
                      >
                        Salary Slip
                      </Button>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {mainTab === 'upad' && (
        <Grid container spacing={1.5}>
          {upadsList.map((u) => (
            <Grid key={u.id} size={{ xs: 12, md: 6 }}>
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Box>
                      <Typography variant="subtitle1" fontWeight={800}>
                        {u.worker?.name} ({u.worker?.workerCode})
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {u.worker?.department} • {formatDate(u.upadDate)} • {u.paymentMode}
                      </Typography>
                      {u.notes && (
                        <Typography variant="caption" display="block" color="text.secondary">
                          {u.notes}
                        </Typography>
                      )}
                    </Box>
                    <Box textAlign="right">
                      <Typography variant="subtitle1" fontWeight={800} color="primary.dark">
                        {formatINR(u.amount)}
                      </Typography>
                      <Chip
                        size="small"
                        label={u.status}
                        color={
                          u.status === 'SETTLED'
                            ? 'success'
                            : u.status === 'CANCELLED'
                            ? 'error'
                            : 'warning'
                        }
                      />
                    </Box>
                  </Box>
                  {u.status === 'PENDING' && (
                    <Button
                      size="small"
                      color="error"
                      onClick={async () => {
                        await apiClient.post(`/workers/upad/${u.id}/cancel`);
                        await loadAll();
                      }}
                    >
                      Cancel Upad
                    </Button>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
          {upadsList.length === 0 && (
            <Grid size={12}>
              <Card>
                <CardContent sx={{ textAlign: 'center', py: 4 }}>
                  <Typography color="text.secondary">No Upad (Advance) records yet.</Typography>
                </CardContent>
              </Card>
            </Grid>
          )}
        </Grid>
      )}

      {/* Option 1: Add / Edit Worker Dialog */}
      <Dialog
        open={workerDialogOpen}
        onClose={() => setWorkerDialogOpen(false)}
        fullScreen={fullScreen}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle fontWeight={700}>
          {editingWorker ? `Edit Worker (${editingWorker.workerCode})` : 'Add New Worker'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            {editingWorker && (
              <TextField label="Worker ID" value={editingWorker.workerCode} disabled />
            )}
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Worker Name"
                  value={workerForm.name}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, name: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Mobile Number"
                  inputProps={{ inputMode: 'tel' }}
                  value={workerForm.mobile}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, mobile: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  select
                  label="Department"
                  value={workerForm.department}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, department: e.target.value }))}
                >
                  {DEPARTMENTS.map((d) => (
                    <MenuItem key={d} value={d}>
                      {d}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  select
                  label="Salary Type"
                  value={workerForm.salaryType}
                  onChange={(e) =>
                    setWorkerForm((f) => ({ ...f, salaryType: e.target.value as SalaryType }))
                  }
                >
                  <MenuItem value="MONTHLY">Monthly</MenuItem>
                  <MenuItem value="DAILY">Daily</MenuItem>
                  <MenuItem value="HOURLY">Hourly</MenuItem>
                  <MenuItem value="PER_SHIFT">Per Shift</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label={
                    workerForm.salaryType === 'MONTHLY'
                      ? 'Basic Salary (₹)'
                      : `${SALARY_TYPE_LABELS[workerForm.salaryType]} Rate (₹)`
                  }
                  type="number"
                  inputProps={{ inputMode: 'decimal' }}
                  value={workerForm.baseRate}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, baseRate: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Joining Date"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  value={workerForm.joiningDate}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, joiningDate: e.target.value }))}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Bank Details (Optional)"
                  value={workerForm.bankDetails}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, bankDetails: e.target.value }))}
                />
              </Grid>
              <Grid size={12}>
                <TextField
                  label="Address"
                  value={workerForm.address}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, address: e.target.value }))}
                />
              </Grid>
              <Grid size={12}>
                <TextField
                  label="Notes"
                  multiline
                  rows={2}
                  value={workerForm.notes}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </Grid>
            </Grid>
            <FormControlLabel
              control={
                <Switch
                  color="success"
                  checked={workerForm.isActive}
                  onChange={(e) => setWorkerForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
              }
              label={workerForm.isActive ? 'Active (On)' : 'Inactive (Off)'}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setWorkerDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveWorker} disabled={savingWorker}>
            {savingWorker ? 'Saving...' : 'Save Worker'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Option 2: Add / Edit Salary Dialog */}
      <Dialog
        open={salaryDialogOpen}
        onClose={() => setSalaryDialogOpen(false)}
        fullScreen={fullScreen}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle fontWeight={700}>
          {editingSalary ? 'Edit Salary Record' : 'Add Worker Salary'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <Autocomplete
              options={workers}
              disabled={!!editingSalary}
              getOptionLabel={(w) => `${w.name} (${w.workerCode} • ${w.department})`}
              value={selectedWorker}
              onChange={(_e, val) => {
                setSelectedWorker(val);
                if (val && !editingSalary) {
                  setSalaryForm((f) => ({
                    ...f,
                    presentDays: val.salaryType === 'MONTHLY' ? f.workingDays : '1',
                  }));
                  fetchPendingUpadForWorker(val.id);
                }
              }}
              renderInput={(params) => <TextField {...params} label="Select Worker" />}
            />

            {selectedWorker && (
              <Box sx={{ p: 1.25, bgcolor: '#EFF6FF', borderRadius: 2 }}>
                <Typography variant="caption" color="primary.dark" fontWeight={700}>
                  Worker ID: {selectedWorker.workerCode} • Dept: {selectedWorker.department} • Type:{' '}
                  {SALARY_TYPE_LABELS[selectedWorker.salaryType]} ({formatINR(selectedWorker.baseRate)})
                </Typography>
              </Box>
            )}

            {!editingSalary && pendingUpadsForSalary.length > 0 && (
              <Alert severity="info">
                Fetched <strong>{pendingUpadsForSalary.length} pending Upad</strong> entry(s) totaling{' '}
                <strong>{formatINR(salaryForm.upadDeduction)}</strong>. This will be deducted from
                Net Salary and marked Settled when finalized.
              </Alert>
            )}

            <Grid container spacing={1.5}>
              <Grid size={6}>
                <TextField
                  select
                  label="Salary Month"
                  disabled={!!editingSalary}
                  value={salaryForm.salaryMonth}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, salaryMonth: e.target.value }))}
                >
                  {MONTHS.map((m, idx) => (
                    <MenuItem key={m} value={String(idx + 1)}>
                      {m}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={6}>
                <TextField
                  label="Salary Year"
                  type="number"
                  disabled={!!editingSalary}
                  inputProps={{ inputMode: 'numeric' }}
                  value={salaryForm.salaryYear}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, salaryYear: e.target.value }))}
                />
              </Grid>

              <Grid size={4}>
                <TextField
                  label="Working Days"
                  type="number"
                  inputProps={{ inputMode: 'numeric' }}
                  value={salaryForm.workingDays}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, workingDays: e.target.value }))}
                />
              </Grid>
              <Grid size={4}>
                <TextField
                  label={
                    selectedWorker?.salaryType === 'HOURLY'
                      ? 'Worked Hours'
                      : selectedWorker?.salaryType === 'PER_SHIFT'
                      ? 'Shifts Done'
                      : 'Present Days'
                  }
                  type="number"
                  inputProps={{ inputMode: 'decimal' }}
                  value={salaryForm.presentDays}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, presentDays: e.target.value }))}
                />
              </Grid>
              <Grid size={4}>
                <TextField
                  label="Absent Days"
                  type="number"
                  inputProps={{ inputMode: 'decimal' }}
                  value={salaryForm.absentDays}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, absentDays: e.target.value }))}
                />
              </Grid>

              <Grid size={4}>
                <TextField
                  label="Bonus (₹)"
                  type="number"
                  inputProps={{ inputMode: 'decimal' }}
                  value={salaryForm.bonus}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, bonus: e.target.value }))}
                />
              </Grid>
              <Grid size={4}>
                <TextField
                  label="Upad Ded. (₹)"
                  type="number"
                  inputProps={{ inputMode: 'decimal' }}
                  value={salaryForm.upadDeduction}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, upadDeduction: e.target.value }))}
                />
              </Grid>
              <Grid size={4}>
                <TextField
                  label="Other Ded. (₹)"
                  type="number"
                  inputProps={{ inputMode: 'decimal' }}
                  value={salaryForm.otherDeductions}
                  onChange={(e) =>
                    setSalaryForm((f) => ({ ...f, otherDeductions: e.target.value }))
                  }
                />
              </Grid>

              <Grid size={6}>
                <TextField
                  label="Paid Amount (₹)"
                  type="number"
                  inputProps={{ inputMode: 'decimal' }}
                  value={salaryForm.paidAmount}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, paidAmount: e.target.value }))}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  select
                  label="Payment Mode"
                  value={salaryForm.paymentMode}
                  onChange={(e) =>
                    setSalaryForm((f) => ({ ...f, paymentMode: e.target.value as PaymentMethod }))
                  }
                >
                  <MenuItem value="CASH">Cash</MenuItem>
                  <MenuItem value="UPI">UPI</MenuItem>
                  <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
                  <MenuItem value="CARD">Card</MenuItem>
                </TextField>
              </Grid>
              <Grid size={6}>
                <TextField
                  label="Payment Date"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  value={salaryForm.paymentDate}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, paymentDate: e.target.value }))}
                />
              </Grid>
              <Grid size={6}>
                <TextField
                  label="Remarks"
                  value={salaryForm.remarks}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, remarks: e.target.value }))}
                />
              </Grid>
            </Grid>

            <Box sx={{ p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2 }}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2">Payable Basic</Typography>
                <Typography variant="body2" fontWeight={700}>
                  {formatINR(salaryPreview.basicSalary)}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2">Gross Salary</Typography>
                <Typography variant="body2" fontWeight={700}>
                  {formatINR(salaryPreview.grossSalary)}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between" mt={0.5}>
                <Typography variant="subtitle1" fontWeight={800} color="primary.dark">
                  Net Salary
                </Typography>
                <Typography variant="subtitle1" fontWeight={800} color="primary.dark">
                  {formatINR(salaryPreview.netSalary)}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="caption" color="error.main">
                  Remaining Balance
                </Typography>
                <Typography variant="caption" fontWeight={700} color="error.main">
                  {formatINR(salaryPreview.remainingAmount)}
                </Typography>
              </Stack>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1, flexWrap: 'wrap' }}>
          <Button onClick={() => setSalaryDialogOpen(false)}>Cancel</Button>
          <Button
            variant="outlined"
            onClick={() => handleSaveSalary(true)}
            disabled={savingSalary}
          >
            Save as Draft
          </Button>
          <Button
            variant="contained"
            onClick={() => handleSaveSalary(false)}
            disabled={savingSalary}
          >
            {savingSalary ? 'Saving...' : 'Save Salary'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Worker Profile Dialog */}
      <Dialog
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        fullScreen={fullScreen}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle fontWeight={800}>
          {profileData?.worker.name} ({profileData?.worker.workerCode})
        </DialogTitle>
        <DialogContent dividers>
          {profileData && (
            <Stack spacing={2}>
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Box sx={{ p: 1.5, bgcolor: '#F8FAFC', borderRadius: 2 }}>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Personal & Employment Details
                    </Typography>
                    <Typography variant="body2">Mobile: {profileData.worker.mobile}</Typography>
                    <Typography variant="body2">
                      Department: {profileData.worker.department}
                    </Typography>
                    <Typography variant="body2">
                      Joining Date: {formatDate(profileData.worker.joiningDate)}
                    </Typography>
                    <Typography variant="body2">
                      Salary Type: {SALARY_TYPE_LABELS[profileData.worker.salaryType]} •{' '}
                      {formatINR(profileData.worker.baseRate)}
                    </Typography>
                    {profileData.worker.bankDetails && (
                      <Typography variant="body2">
                        Bank: {profileData.worker.bankDetails}
                      </Typography>
                    )}
                    {profileData.worker.address && (
                      <Typography variant="body2">Address: {profileData.worker.address}</Typography>
                    )}
                  </Box>
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <Box sx={{ p: 1.5, bgcolor: '#EFF6FF', borderRadius: 2 }}>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Attendance & Payment Summary
                    </Typography>
                    <Typography variant="body2">
                      Salary Periods: {profileData.attendanceSummary.recordsCount}
                    </Typography>
                    <Typography variant="body2">
                      Total Present / Units: {profileData.attendanceSummary.totalPresentDays}
                    </Typography>
                    <Typography variant="body2">
                      Total Absent Days: {profileData.attendanceSummary.totalAbsentDays}
                    </Typography>
                    <Divider sx={{ my: 1 }} />
                    <Typography variant="body2" color="success.dark" fontWeight={700}>
                      Total Paid: {formatINR(profileData.advanceSummary.totalPaid)}
                    </Typography>
                    <Typography variant="body2" color="error.main" fontWeight={700}>
                      Pending Salary: {formatINR(profileData.advanceSummary.totalPending)}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>

              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle1" fontWeight={800}>
                  Salary History
                </Typography>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Add />}
                  onClick={() => openAddSalary(profileData.worker)}
                >
                  Add Salary
                </Button>
              </Box>

              <Stack spacing={1}>
                {profileData.worker.salaries?.map((sal) => (
                  <Card key={sal.id} variant="outlined">
                    <CardContent sx={{ p: 1.5 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
                        <Typography fontWeight={700}>
                          {MONTHS[sal.salaryMonth - 1]} {sal.salaryYear}
                        </Typography>
                        <Chip
                          size="small"
                          label={sal.paymentStatus.replace('_', ' ')}
                          color={getStatusChipColor(sal.paymentStatus)}
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                        Basic: {formatINR(sal.basicSalary)} • Days/Units: {sal.presentDays}/
                        {sal.workingDays} • Gross: {formatINR(sal.grossSalary)} • Deductions:{' '}
                        {formatINR(sal.otherDeductions)}
                      </Typography>
                      <Stack direction="row" justifyContent="space-between" mb={1}>
                        <Typography variant="body2" fontWeight={700}>
                          Net: {formatINR(sal.netSalary)}
                        </Typography>
                        <Typography variant="body2" color="success.dark" fontWeight={700}>
                          Paid: {formatINR(sal.paidAmount)}
                        </Typography>
                        <Typography variant="body2" color="error.main" fontWeight={700}>
                          Pending: {formatINR(sal.remainingAmount)}
                        </Typography>
                      </Stack>
                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        {sal.paymentStatus !== 'PAID' && (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => openEditSalary(sal, profileData.worker)}
                          >
                            Edit
                          </Button>
                        )}
                        {sal.paymentStatus === 'DRAFT' && (
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            startIcon={<CheckCircle />}
                            onClick={() => handleConvertDraftToPaid(sal)}
                          >
                            Convert to Paid
                          </Button>
                        )}
                        {sal.paymentStatus !== 'DRAFT' && Number(sal.remainingAmount) > 0 && (
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            onClick={() => setPaySalaryTarget(sal)}
                          >
                            Pay Balance
                          </Button>
                        )}
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Print />}
                          onClick={() => printSalarySlip(sal, profileData.worker)}
                        >
                          Print Slip
                        </Button>
                      </Stack>
                    </CardContent>
                  </Card>
                ))}
                {(!profileData.worker.salaries || profileData.worker.salaries.length === 0) && (
                  <Typography variant="body2" color="text.secondary" textAlign="center" py={2}>
                    No salary history recorded yet for this worker.
                  </Typography>
                )}
              </Stack>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 1.5 }}>
          <Button onClick={() => setProfileOpen(false)} fullWidth variant="outlined">
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <PaymentRecordDialog
        open={!!paySalaryTarget}
        onClose={() => setPaySalaryTarget(null)}
        title={`Pay Salary Balance`}
        maxAmount={Number(paySalaryTarget?.remainingAmount ?? 0)}
        onSubmit={async ({ amount, paymentMethod }) => {
          if (!paySalaryTarget) return;
          await apiClient.post(`/workers/salaries/${paySalaryTarget.id}/pay`, {
            amount,
            paymentMethod,
          });
          await loadAll();
          if (profileOpen && profileData) {
            await openWorkerProfile(profileData.worker.id);
          }
        }}
      />

      {/* Add Upad (Worker Advance) Dialog */}
      <Dialog
        open={upadDialogOpen}
        onClose={() => setUpadDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={700}>Record Worker Upad (Advance)</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <Autocomplete
              options={workers}
              getOptionLabel={(w) => `${w.name} (${w.workerCode} • ${w.department})`}
              value={upadWorker}
              onChange={(_e, val) => setUpadWorker(val)}
              renderInput={(params) => <TextField {...params} label="Select Worker" />}
            />
            <TextField
              label="Upad Amount (₹)"
              type="number"
              inputProps={{ inputMode: 'decimal', min: 1 }}
              value={upadForm.amount}
              onChange={(e) => setUpadForm((f) => ({ ...f, amount: e.target.value }))}
            />
            <TextField
              label="Upad Date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={upadForm.upadDate}
              onChange={(e) => setUpadForm((f) => ({ ...f, upadDate: e.target.value }))}
            />
            <TextField
              select
              label="Payment Mode"
              value={upadForm.paymentMode}
              onChange={(e) =>
                setUpadForm((f) => ({ ...f, paymentMode: e.target.value as PaymentMethod }))
              }
            >
              <MenuItem value="CASH">Cash</MenuItem>
              <MenuItem value="UPI">UPI</MenuItem>
              <MenuItem value="BANK_TRANSFER">Bank Transfer</MenuItem>
            </TextField>
            <TextField
              label="Notes / Reason (Optional)"
              value={upadForm.notes}
              onChange={(e) => setUpadForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setUpadDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveUpad} disabled={savingUpad}>
            {savingUpad ? 'Saving...' : 'Save Upad'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
