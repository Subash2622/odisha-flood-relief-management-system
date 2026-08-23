/*
 * Subash Chandra Sahoo
 * Software Engineer
 * Odisha Flood Relief & NGO Management System
 * Copyright (c) 2026 Subash Chandra Sahoo. All rights reserved.
 */
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Grid, Typography, Card, CardContent, Table, TableBody, TableCell,
  TableHead, TableRow, Button, Tabs, Tab, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Alert, MenuItem, Chip, Stack, TablePagination,
} from '@mui/material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import PeopleIcon from '@mui/icons-material/People';
import CampaignIcon from '@mui/icons-material/Campaign';
import ReportIcon from '@mui/icons-material/Report';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, ArcElement } from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { dashboardApi, ceoApi, membershipApi, volunteerApi, floodApi } from '../../api/services';
import StatCard from '../../components/common/StatCard';
import PageHeader from '../../components/common/PageHeader';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, ArcElement);

const ODSHA_DISTRICTS = [
  'Angul', 'Balangir', 'Balasore', 'Bargarh', 'Bhadrak', 'Boudh', 'Cuttack',
  'Deogarh', 'Dhenkanal', 'Gajapati', 'Ganjam', 'Jagatsinghpur', 'Jajpur',
  'Jharsuguda', 'Kalahandi', 'Kandhamal', 'Kendrapara', 'Kendujhar', 'Khordha',
  'Koraput', 'Malkangiri', 'Mayurbhanj', 'Nabarangpur', 'Nayagarh', 'Nuapada',
  'Puri', 'Rayagada', 'Sambalpur', 'Subarnapur', 'Sundargarh',
];

function statusChip(status) {
  const s = (status || '').toUpperCase();
  const color = s === 'APPROVED' || s === 'ACCEPTED' || s === 'RESOLVED' ? 'success'
    : s === 'PENDING' ? 'warning'
      : s === 'REJECTED' ? 'error'
        : 'default';
  return <Chip size="small" label={status || '-'} color={color} />;
}

function roleLabel(role) {
  return (role || '').replace(/^ROLE_/, '');
}

function roleChip(role) {
  const label = roleLabel(role);
  const color = label === 'CEO' ? 'secondary'
    : label === 'ADMIN' ? 'error'
      : label === 'MEMBER' ? 'success'
        : label === 'VOLUNTEER' ? 'info'
          : 'default';
  return <Chip key={role} size="small" label={label} color={color} sx={{ mr: 0.5, mb: 0.5 }} />;
}

function accountTypeLabel(user) {
  const roles = (user.roles || []).map(roleLabel);
  if (roles.includes('CEO')) return 'CEO';
  if (roles.includes('ADMIN')) return 'Admin';
  const parts = [];
  if (roles.includes('MEMBER') || user.membershipStatus) parts.push('Member');
  if (roles.includes('VOLUNTEER') || user.volunteerStatus) parts.push('Volunteer');
  if (parts.length === 0) return 'User';
  return parts.join(' + ');
}

export default function CeoDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState(0);
  const [users, setUsers] = useState([]);
  const [userPage, setUserPage] = useState(0);
  const [userRowsPerPage, setUserRowsPerPage] = useState(10);
  const [userTotal, setUserTotal] = useState(0);
  const [usersLoading, setUsersLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [org, setOrg] = useState(null);
  const [members, setMembers] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [floodReports, setFloodReports] = useState([]);
  const [adminDialog, setAdminDialog] = useState(false);
  const [adminForm, setAdminForm] = useState({ username: '', email: '', password: '', fullName: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [popups, setPopups] = useState([]);
  const [popupDialog, setPopupDialog] = useState(false);
  const [popupForm, setPopupForm] = useState({ title: '', message: '', type: 'SUGGESTION', priority: 0 });
  const [extendDialog, setExtendDialog] = useState({ open: false, memberId: null, months: 12 });
  const [assignDialog, setAssignDialog] = useState({ open: false, volunteerId: null, area: '', district: 'Cuttack' });

  const showOk = (text) => { setErr(''); setMsg(text); };
  const showErr = (e, fallback) => setErr(e?.response?.data?.message || fallback);

  const refreshDashboard = useCallback(() => {
    dashboardApi.ceo().then(setData).catch(() => {});
  }, []);

  const loadMembers = useCallback(() => {
    membershipApi.getAll({ size: 50 }).then((d) => setMembers(d.content || [])).catch((e) => showErr(e, 'Failed to load members'));
  }, []);

  const loadVolunteers = useCallback(() => {
    volunteerApi.getAll({ size: 50 }).then((d) => setVolunteers(d.content || [])).catch((e) => showErr(e, 'Failed to load volunteers'));
  }, []);

  const loadFloodReports = useCallback(() => {
    floodApi.getAll({ size: 50 }).then((d) => setFloodReports(d.content || [])).catch((e) => showErr(e, 'Failed to load flood reports'));
  }, []);

  const loadUsers = useCallback(() => {
    setUsersLoading(true);
    ceoApi.users({ page: userPage, size: userRowsPerPage, sort: 'createdAt,desc' })
      .then((d) => {
        setUsers(d.content || []);
        setUserTotal(d.totalElements || 0);
      })
      .catch((e) => showErr(e, 'Failed to load users'))
      .finally(() => setUsersLoading(false));
  }, [userPage, userRowsPerPage]);

  const loadPopups = () => ceoApi.popups().then(setPopups).catch(() => {});

  useEffect(() => {
    refreshDashboard();
    ceoApi.organization().then(setOrg).catch(() => {});
  }, [refreshDashboard]);

  useEffect(() => {
    if (tab === 1) loadFloodReports();
    if (tab === 2) loadMembers();
    if (tab === 3) loadVolunteers();
    if (tab === 4) loadUsers();
    if (tab === 5) ceoApi.auditLogs({ size: 30 }).then((d) => setAuditLogs(d.content || [])).catch(() => {});
    if (tab === 6) ceoApi.payments({ size: 30 }).then((d) => setPayments(d.content || [])).catch(() => {});
    if (tab === 8) loadPopups();
  }, [tab, loadFloodReports, loadMembers, loadVolunteers, loadUsers]);

  const exportExcel = async () => { await ceoApi.exportDonationsExcel(); };
  const exportPdf = async () => { await ceoApi.exportDonationsPdf(); };

  const createAdmin = async () => {
    try {
      await ceoApi.createAdmin(adminForm);
      setAdminDialog(false);
      showOk('Admin created successfully');
      setAdminForm({ username: '', email: '', password: '', fullName: '' });
    } catch (e) {
      showErr(e, 'Failed to create admin');
    }
  };

  const createPopup = async () => {
    if (!popupForm.title.trim() || !popupForm.message.trim()) {
      setErr('Popup title and message are required');
      return;
    }
    try {
      await ceoApi.createPopup({ ...popupForm, priority: Number(popupForm.priority) || 0 });
      setPopupDialog(false);
      setPopupForm({ title: '', message: '', type: 'SUGGESTION', priority: 0 });
      showOk('Home popup published');
      loadPopups();
    } catch (e) {
      showErr(e, 'Failed to create popup');
    }
  };

  const updateFlood = async (id, status) => {
    try {
      await floodApi.updateStatus(id, { status, remarks: `Updated by CEO to ${status}` });
      showOk(`Flood report marked as ${status}`);
      loadFloodReports();
      refreshDashboard();
    } catch (e) {
      showErr(e, 'Failed to update flood report');
    }
  };

  if (!data) return <Typography>Loading CEO dashboard...</Typography>;

  const monthlyLabels = Object.keys(data.monthlyTrend || {});
  const monthlyValues = Object.values(data.monthlyTrend || {}).map((v) => parseFloat(v));
  const districtLabels = Object.keys(data.districtReports || {});
  const districtValues = Object.values(data.districtReports || {});

  return (
    <Box>
      <PageHeader title="CEO Dashboard" subtitle="Financial overview, flood reports, members & volunteers" />
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}
      {err && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr('')}>{err}</Alert>}

      <Grid container spacing={2} mb={3}>
        <Grid item xs={6} md={3}><StatCard title="Total Donations" value={`₹${data.totalDonations?.toLocaleString()}`} icon={<AttachMoneyIcon />} /></Grid>
        <Grid item xs={6} md={3}><StatCard title="Today's Donations" value={`₹${data.todayDonations?.toLocaleString()}`} color="success.main" /></Grid>
        <Grid item xs={6} md={3}><StatCard title="Monthly" value={`₹${data.monthlyDonations?.toLocaleString()}`} /></Grid>
        <Grid item xs={6} md={3}><StatCard title="Yearly" value={`₹${data.yearlyDonations?.toLocaleString()}`} /></Grid>
        <Grid item xs={6} md={3}><StatCard title="Members" value={data.totalMembers} icon={<PeopleIcon />} /></Grid>
        <Grid item xs={6} md={3}><StatCard title="Volunteers" value={data.totalVolunteers} icon={<PeopleIcon />} /></Grid>
        <Grid item xs={6} md={3}><StatCard title="Active Campaigns" value={data.activeCampaigns} icon={<CampaignIcon />} /></Grid>
        <Grid item xs={6} md={3}><StatCard title="Flood Reports" value={data.floodReports} icon={<ReportIcon />} color="error.main" /></Grid>
      </Grid>

      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} md={8}>
          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Monthly Donation Trend</Typography>
            <Line data={{
              labels: monthlyLabels,
              datasets: [{ label: 'Donations (₹)', data: monthlyValues, borderColor: '#1565c0', tension: 0.3 }],
            }} />
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Flood Reports by District</Typography>
            <Doughnut data={{
              labels: districtLabels,
              datasets: [{ data: districtValues, backgroundColor: ['#1565c0', '#ff6f00', '#2e7d32', '#d32f2f', '#7b1fa2'] }],
            }} />
          </CardContent></Card>
        </Grid>
      </Grid>

      <Box display="flex" gap={1} mb={2} flexWrap="wrap">
        <Button variant="contained" color="error" onClick={() => setTab(1)}>Flood Reports</Button>
        <Button variant="contained" onClick={() => setTab(2)}>Manage Members</Button>
        <Button variant="contained" color="success" onClick={() => setTab(3)}>Manage Volunteers</Button>
        <Button variant="contained" color="info" onClick={() => setTab(4)}>All Users</Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/admin')}>Admin Approvals Page</Button>
        <Button variant="contained" onClick={exportExcel}>Donations Excel</Button>
        <Button variant="contained" color="secondary" onClick={exportPdf}>Donations PDF</Button>
        <Button variant="outlined" onClick={() => setAdminDialog(true)}>Create Admin</Button>
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }} variant="scrollable" scrollButtons="auto">
        <Tab label="Recent Transactions" />
        <Tab label="Flood Reports" />
        <Tab label="Members" />
        <Tab label="Volunteers" />
        <Tab label="All Users" />
        <Tab label="Audit Logs" />
        <Tab label="Payments" />
        <Tab label="Bank Details" />
        <Tab label="Home Popups" />
      </Tabs>

      {tab === 0 && (
        <Card><CardContent>
          <Table size="small">
            <TableHead><TableRow><TableCell>ID</TableCell><TableCell>Donor</TableCell><TableCell>Amount</TableCell><TableCell>Status</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
            <TableBody>
              {(data.recentTransactions || []).map((t) => (
                <TableRow key={t.donationId}>
                  <TableCell>{t.donationId}</TableCell>
                  <TableCell>{t.donorName}</TableCell>
                  <TableCell>₹{t.amount?.toLocaleString()}</TableCell>
                  <TableCell>{t.status}</TableCell>
                  <TableCell>{t.createdAt?.substring(0, 10)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 1 && (
        <Card><CardContent>
          <Typography variant="h6" gutterBottom>Flood Reports — Accept / Resolve / Reject</Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Village</TableCell>
                <TableCell>District</TableCell>
                <TableCell>Urgency</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {floodReports.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.village}</TableCell>
                  <TableCell>{r.district}</TableCell>
                  <TableCell>{r.urgency}</TableCell>
                  <TableCell>{statusChip(r.status)}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                      {r.status !== 'ACCEPTED' && (
                        <Button size="small" variant="contained" color="success" onClick={() => updateFlood(r.id, 'ACCEPTED')}>Accept</Button>
                      )}
                      {r.status !== 'RESOLVED' && (
                        <Button size="small" variant="contained" onClick={() => updateFlood(r.id, 'RESOLVED')}>Resolve</Button>
                      )}
                      {r.status !== 'REJECTED' && (
                        <Button size="small" color="error" onClick={() => updateFlood(r.id, 'REJECTED')}>Reject</Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {floodReports.length === 0 && (
                <TableRow><TableCell colSpan={5} align="center">No flood reports yet</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 2 && (
        <Card><CardContent>
          <Typography variant="h6" gutterBottom>Members — Approve / Extend / Remove</Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Membership ID</TableCell>
                <TableCell>Valid Until</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.fullName}</TableCell>
                  <TableCell>{m.email}</TableCell>
                  <TableCell>{m.membershipId || '-'}</TableCell>
                  <TableCell>{m.validUntil || '-'}</TableCell>
                  <TableCell>{statusChip(m.status)}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                      {m.status === 'PENDING' && (
                        <>
                          <Button size="small" variant="contained" color="success" onClick={() =>
                            membershipApi.approve(m.id).then(() => { showOk('Member approved'); loadMembers(); refreshDashboard(); }).catch((e) => showErr(e, 'Approve failed'))
                          }>Approve</Button>
                          <Button size="small" color="warning" onClick={() =>
                            membershipApi.reject(m.id).then(() => { showOk('Member rejected'); loadMembers(); }).catch((e) => showErr(e, 'Reject failed'))
                          }>Reject</Button>
                        </>
                      )}
                      {m.status === 'APPROVED' && (
                        <Button size="small" variant="outlined" onClick={() => setExtendDialog({ open: true, memberId: m.id, months: 12 })}>
                          Extend Tenure
                        </Button>
                      )}
                      <Button size="small" color="error" onClick={() => {
                        if (window.confirm(`Remove membership for ${m.fullName}?`)) {
                          membershipApi.remove(m.id).then(() => { showOk('Membership removed'); loadMembers(); refreshDashboard(); }).catch((e) => showErr(e, 'Remove failed'));
                        }
                      }}>Remove</Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {members.length === 0 && (
                <TableRow><TableCell colSpan={6} align="center">No members yet</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 3 && (
        <Card><CardContent>
          <Typography variant="h6" gutterBottom>Volunteers — Approve / Assign / Remove</Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Volunteer ID</TableCell>
                <TableCell>Area / District</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {volunteers.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>{v.fullName}</TableCell>
                  <TableCell>{v.email}</TableCell>
                  <TableCell>{v.volunteerId || '-'}</TableCell>
                  <TableCell>{[v.assignedArea, v.assignedDistrict].filter(Boolean).join(', ') || '-'}</TableCell>
                  <TableCell>{statusChip(v.status)}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                      {v.status === 'PENDING' && (
                        <>
                          <Button size="small" variant="contained" color="success" onClick={() =>
                            volunteerApi.approve(v.id).then(() => { showOk('Volunteer approved'); loadVolunteers(); refreshDashboard(); }).catch((e) => showErr(e, 'Approve failed'))
                          }>Approve</Button>
                          <Button size="small" color="warning" onClick={() =>
                            volunteerApi.reject(v.id).then(() => { showOk('Volunteer rejected'); loadVolunteers(); }).catch((e) => showErr(e, 'Reject failed'))
                          }>Reject</Button>
                        </>
                      )}
                      {v.status === 'APPROVED' && (
                        <Button size="small" variant="outlined" onClick={() =>
                          setAssignDialog({ open: true, volunteerId: v.id, area: v.assignedArea || '', district: v.assignedDistrict || 'Cuttack' })
                        }>Assign Area</Button>
                      )}
                      <Button size="small" color="error" onClick={() => {
                        if (window.confirm(`Remove volunteer ${v.fullName}?`)) {
                          volunteerApi.remove(v.id).then(() => { showOk('Volunteer removed'); loadVolunteers(); refreshDashboard(); }).catch((e) => showErr(e, 'Remove failed'));
                        }
                      }}>Remove</Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {volunteers.length === 0 && (
                <TableRow><TableCell colSpan={6} align="center">No volunteers yet</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 4 && (
        <Card><CardContent>
          <Typography variant="h6" gutterBottom>
            All Registered Users — Account Type & Status
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            View every registered account in one place: User / Member / Volunteer roles, membership & volunteer approval status, and whether the account is active.
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Username</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Account Type</TableCell>
                <TableCell>Roles</TableCell>
                <TableCell>Membership</TableCell>
                <TableCell>Volunteer</TableCell>
                <TableCell>Account</TableCell>
                <TableCell>Joined</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {usersLoading ? (
                <TableRow><TableCell colSpan={10} align="center">Loading users...</TableCell></TableRow>
              ) : users.length === 0 ? (
                <TableRow><TableCell colSpan={10} align="center">No users found</TableCell></TableRow>
              ) : users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>{u.username}</TableCell>
                  <TableCell>{u.fullName}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <Chip size="small" label={accountTypeLabel(u)} color="primary" variant="outlined" />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                      {(u.roles || []).map(roleChip)}
                    </Box>
                  </TableCell>
                  <TableCell>
                    {u.membershipStatus ? statusChip(u.membershipStatus) : <Chip size="small" label="—" variant="outlined" />}
                  </TableCell>
                  <TableCell>
                    {u.volunteerStatus ? statusChip(u.volunteerStatus) : <Chip size="small" label="—" variant="outlined" />}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={u.enabled === false ? 'Disabled' : 'Active'}
                      color={u.enabled === false ? 'error' : 'success'}
                    />
                  </TableCell>
                  <TableCell>{u.createdAt ? String(u.createdAt).substring(0, 10) : '—'}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      {u.enabled !== false && (
                        <Button
                          size="small"
                          color="warning"
                          onClick={() =>
                            ceoApi.disableUser(u.id)
                              .then(() => { showOk('User disabled'); loadUsers(); })
                              .catch((e) => showErr(e, 'Disable failed'))
                          }
                        >
                          Disable
                        </Button>
                      )}
                      {!u.roles?.some((r) => roleLabel(r) === 'CEO') && (
                        <Button
                          size="small"
                          color="error"
                          onClick={() => {
                            if (window.confirm(`Delete user ${u.username}?`)) {
                              ceoApi.deleteUser(u.id)
                                .then(() => { showOk('User deleted'); loadUsers(); })
                                .catch((e) => showErr(e, 'Delete failed'));
                            }
                          }}
                        >
                          Delete
                        </Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div"
            count={userTotal}
            page={userPage}
            onPageChange={(_, newPage) => setUserPage(newPage)}
            rowsPerPage={userRowsPerPage}
            onRowsPerPageChange={(e) => {
              setUserRowsPerPage(parseInt(e.target.value, 10));
              setUserPage(0);
            }}
            rowsPerPageOptions={[5, 10, 25, 50]}
          />
        </CardContent></Card>
      )}

      {tab === 5 && (
        <Card><CardContent>
          <Table size="small">
            <TableHead><TableRow><TableCell>Action</TableCell><TableCell>User</TableCell><TableCell>Details</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
            <TableBody>
              {auditLogs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell>{l.action}</TableCell>
                  <TableCell>{l.username || l.user?.username || '-'}</TableCell>
                  <TableCell>{l.details}</TableCell>
                  <TableCell>{l.createdAt?.substring(0, 19)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 6 && (
        <Card><CardContent>
          <Table size="small">
            <TableHead><TableRow><TableCell>Transaction ID</TableCell><TableCell>Amount</TableCell><TableCell>Method</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.paymentId}</TableCell>
                  <TableCell>₹{p.amount?.toLocaleString()}</TableCell>
                  <TableCell>{p.paymentMethod}</TableCell>
                  <TableCell>{p.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 7 && org && (
        <Card><CardContent>
          <Typography><strong>Bank:</strong> {org.bankName}</Typography>
          <Typography><strong>Account:</strong> {org.bankAccountNumber}</Typography>
          <Typography><strong>IFSC:</strong> {org.bankIfsc}</Typography>
          <Typography><strong>UPI:</strong> {org.upiId}</Typography>
        </CardContent></Card>
      )}

      {tab === 8 && (
        <Card><CardContent>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
            <Typography variant="h6">Home screen popups</Typography>
            <Button variant="contained" onClick={() => setPopupDialog(true)}>Create Popup</Button>
          </Box>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell>Title</TableCell>
                <TableCell>Message</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {popups.map((p) => (
                <TableRow key={p.id}>
                  <TableCell><Chip size="small" label={p.type} color={p.type === 'BUG' ? 'error' : p.type === 'WARNING' ? 'warning' : 'info'} /></TableCell>
                  <TableCell>{p.title}</TableCell>
                  <TableCell>{p.message?.substring(0, 60)}{p.message?.length > 60 ? '...' : ''}</TableCell>
                  <TableCell>
                    <Chip size="small" label={p.isActive ? 'Active' : 'Off'} color={p.isActive ? 'success' : 'default'} />
                  </TableCell>
                  <TableCell>
                    <Button size="small" onClick={() => ceoApi.togglePopup(p.id).then(loadPopups)}>
                      {p.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button size="small" color="error" onClick={() => ceoApi.deletePopup(p.id).then(loadPopups)}>Delete</Button>
                  </TableCell>
                </TableRow>
              ))}
              {popups.length === 0 && (
                <TableRow><TableCell colSpan={5} align="center">No popups yet</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {data.topDonors?.length > 0 && tab === 0 && (
        <Card sx={{ mt: 3 }}><CardContent>
          <Typography variant="h6" gutterBottom>Top Donors</Typography>
          <Bar data={{
            labels: data.topDonors.map((d) => d.name),
            datasets: [{ label: 'Amount (₹)', data: data.topDonors.map((d) => d.amount), backgroundColor: '#1565c0' }],
          }} options={{ indexAxis: 'y' }} />
        </CardContent></Card>
      )}

      <Dialog open={adminDialog} onClose={() => setAdminDialog(false)}>
        <DialogTitle>Create Admin</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Username" margin="dense" value={adminForm.username} onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })} />
          <TextField fullWidth label="Email" margin="dense" value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} />
          <TextField fullWidth label="Full Name" margin="dense" value={adminForm.fullName} onChange={(e) => setAdminForm({ ...adminForm, fullName: e.target.value })} />
          <TextField fullWidth label="Password" type="password" margin="dense" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAdminDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={createAdmin}>Create</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={extendDialog.open} onClose={() => setExtendDialog({ open: false, memberId: null, months: 12 })}>
        <DialogTitle>Extend Membership Tenure</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth select label="Extend by" margin="dense" value={extendDialog.months}
            onChange={(e) => setExtendDialog({ ...extendDialog, months: Number(e.target.value) })}
          >
            <MenuItem value={3}>3 months</MenuItem>
            <MenuItem value={6}>6 months</MenuItem>
            <MenuItem value={12}>1 year</MenuItem>
            <MenuItem value={24}>2 years</MenuItem>
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExtendDialog({ open: false, memberId: null, months: 12 })}>Cancel</Button>
          <Button variant="contained" onClick={() => {
            membershipApi.extend(extendDialog.memberId, extendDialog.months)
              .then(() => {
                showOk(`Membership extended by ${extendDialog.months} months`);
                setExtendDialog({ open: false, memberId: null, months: 12 });
                loadMembers();
              })
              .catch((e) => showErr(e, 'Extend failed'));
          }}>Extend</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={assignDialog.open} onClose={() => setAssignDialog({ open: false, volunteerId: null, area: '', district: 'Cuttack' })}>
        <DialogTitle>Assign Volunteer Area</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Area / Camp" margin="dense" value={assignDialog.area}
            onChange={(e) => setAssignDialog({ ...assignDialog, area: e.target.value })} />
          <TextField fullWidth select label="District" margin="dense" value={assignDialog.district}
            onChange={(e) => setAssignDialog({ ...assignDialog, district: e.target.value })}>
            {ODSHA_DISTRICTS.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignDialog({ open: false, volunteerId: null, area: '', district: 'Cuttack' })}>Cancel</Button>
          <Button variant="contained" onClick={() => {
            volunteerApi.assign(assignDialog.volunteerId, { area: assignDialog.area, district: assignDialog.district })
              .then(() => {
                showOk('Volunteer assigned');
                setAssignDialog({ open: false, volunteerId: null, area: '', district: 'Cuttack' });
                loadVolunteers();
              })
              .catch((e) => showErr(e, 'Assign failed'));
          }}>Assign</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={popupDialog} onClose={() => setPopupDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Home Popup</DialogTitle>
        <DialogContent>
          <TextField fullWidth select label="Type" margin="dense" value={popupForm.type}
            onChange={(e) => setPopupForm({ ...popupForm, type: e.target.value })}>
            <MenuItem value="SUGGESTION">Suggestion</MenuItem>
            <MenuItem value="BUG">Bug Notice</MenuItem>
            <MenuItem value="WARNING">Warning</MenuItem>
            <MenuItem value="OFFER">Offer</MenuItem>
          </TextField>
          <TextField fullWidth label="Title" margin="dense" value={popupForm.title}
            onChange={(e) => setPopupForm({ ...popupForm, title: e.target.value })} />
          <TextField fullWidth label="Message" margin="dense" multiline rows={4} value={popupForm.message}
            onChange={(e) => setPopupForm({ ...popupForm, message: e.target.value })} />
          <TextField fullWidth label="Priority" type="number" margin="dense" value={popupForm.priority}
            onChange={(e) => setPopupForm({ ...popupForm, priority: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPopupDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={createPopup}>Publish</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
