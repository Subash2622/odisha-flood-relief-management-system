/*
 * Subash Chandra Sahoo
 * Software Engineer
 * Odisha Flood Relief & NGO Management System
 * Copyright (c) 2026 Subash Chandra Sahoo. All rights reserved.
 */
import { useEffect, useState } from 'react';
import {
  Box, Grid, Typography, Card, CardContent, Table, TableBody, TableCell,
  TableHead, TableRow, Button, Tabs, Tab, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, MenuItem, Alert, Stack, Chip,
} from '@mui/material';
import { dashboardApi, membershipApi, volunteerApi, floodApi, reliefApi } from '../../api/services';
import StatCard from '../../components/common/StatCard';
import PageHeader from '../../components/common/PageHeader';

const RELIEF_ITEMS = ['FOOD_KITS', 'MEDICINE', 'BLANKETS', 'WATER', 'BABY_FOOD', 'CLOTHES', 'TENTS'];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState(0);
  const [pendingMembers, setPendingMembers] = useState([]);
  const [pendingVolunteers, setPendingVolunteers] = useState([]);
  const [floodReports, setFloodReports] = useState([]);
  const [reliefHistory, setReliefHistory] = useState([]);
  const [reliefOpen, setReliefOpen] = useState(false);
  const [reliefForm, setReliefForm] = useState({ itemType: 'FOOD_KITS', quantity: 1, village: '', district: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const showOk = (text) => { setErr(''); setMsg(text); };
  const showErr = (e, fallback) => setErr(e?.response?.data?.message || fallback);

  const refreshStats = () => dashboardApi.admin().then(setStats).catch(() => {});
  const loadMembers = () => membershipApi.pending({ size: 50 }).then((d) => setPendingMembers(d.content || [])).catch((e) => showErr(e, 'Failed to load members'));
  const loadVolunteers = () => volunteerApi.pending({ size: 50 }).then((d) => setPendingVolunteers(d.content || [])).catch((e) => showErr(e, 'Failed to load volunteers'));
  const loadFlood = () => floodApi.getAll({ size: 50 }).then((d) => setFloodReports(d.content || [])).catch((e) => showErr(e, 'Failed to load flood reports'));
  const loadRelief = () => reliefApi.history({ size: 50 }).then((d) => setReliefHistory(d.content || [])).catch(() => {});

  useEffect(() => {
    refreshStats();
  }, []);

  useEffect(() => {
    if (tab === 0) loadMembers();
    if (tab === 1) loadVolunteers();
    if (tab === 2) loadFlood();
    if (tab === 3) loadRelief();
  }, [tab]);

  const distribute = async () => {
    try {
      const formData = new FormData();
      formData.append('distribution', new Blob([JSON.stringify(reliefForm)], { type: 'application/json' }));
      await reliefApi.distribute(formData);
      setReliefOpen(false);
      showOk('Relief distribution recorded');
      loadRelief();
    } catch (e) {
      showErr(e, 'Failed to record distribution');
    }
  };

  const updateFlood = async (id, status) => {
    try {
      await floodApi.updateStatus(id, { status, remarks: `Updated by admin to ${status}` });
      showOk(`Flood report marked as ${status}`);
      loadFlood();
      refreshStats();
    } catch (e) {
      showErr(e, 'Failed to update flood report');
    }
  };

  if (!stats) return <Typography>Loading admin dashboard...</Typography>;

  return (
    <Box>
      <PageHeader title="Admin Dashboard" subtitle="Manage approvals, flood reports, and relief distribution" />
      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}
      {err && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr('')}>{err}</Alert>}

      <Grid container spacing={2} mb={3}>
        <Grid item xs={6} md={4}><StatCard title="Pending Members" value={stats.pendingMembers} color="warning.main" /></Grid>
        <Grid item xs={6} md={4}><StatCard title="Pending Volunteers" value={stats.pendingVolunteers} color="warning.main" /></Grid>
        <Grid item xs={6} md={4}><StatCard title="Pending Flood Reports" value={stats.pendingFloodReports} color="error.main" /></Grid>
        <Grid item xs={6} md={4}><StatCard title="Total Members" value={stats.totalMembers} /></Grid>
        <Grid item xs={6} md={4}><StatCard title="Total Volunteers" value={stats.totalVolunteers} /></Grid>
        <Grid item xs={6} md={4}><StatCard title="Active Campaigns" value={stats.activeCampaigns} /></Grid>
      </Grid>

      <Button variant="contained" sx={{ mb: 2 }} onClick={() => setReliefOpen(true)}>Record Relief Distribution</Button>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Pending Memberships" />
        <Tab label="Pending Volunteers" />
        <Tab label="Flood Reports" />
        <Tab label="Relief History" />
      </Tabs>

      {tab === 0 && (
        <Card><CardContent>
          <Table size="small">
            <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Status</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
            <TableBody>
              {pendingMembers.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.fullName}</TableCell>
                  <TableCell>{m.email}</TableCell>
                  <TableCell><Chip size="small" label={m.status} color="warning" /></TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      <Button size="small" variant="contained" color="success" onClick={() =>
                        membershipApi.approve(m.id).then(() => { showOk('Member approved'); loadMembers(); refreshStats(); }).catch((e) => showErr(e, 'Approve failed'))
                      }>Approve</Button>
                      <Button size="small" color="error" onClick={() =>
                        membershipApi.reject(m.id).then(() => { showOk('Member rejected'); loadMembers(); refreshStats(); }).catch((e) => showErr(e, 'Reject failed'))
                      }>Reject</Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {pendingMembers.length === 0 && (
                <TableRow><TableCell colSpan={4} align="center">No pending memberships</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 1 && (
        <Card><CardContent>
          <Table size="small">
            <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Status</TableCell><TableCell>Actions</TableCell></TableRow></TableHead>
            <TableBody>
              {pendingVolunteers.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>{v.fullName}</TableCell>
                  <TableCell>{v.email}</TableCell>
                  <TableCell><Chip size="small" label={v.status} color="warning" /></TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5}>
                      <Button size="small" variant="contained" color="success" onClick={() =>
                        volunteerApi.approve(v.id).then(() => { showOk('Volunteer approved'); loadVolunteers(); refreshStats(); }).catch((e) => showErr(e, 'Approve failed'))
                      }>Approve</Button>
                      <Button size="small" color="error" onClick={() =>
                        volunteerApi.reject(v.id).then(() => { showOk('Volunteer rejected'); loadVolunteers(); refreshStats(); }).catch((e) => showErr(e, 'Reject failed'))
                      }>Reject</Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {pendingVolunteers.length === 0 && (
                <TableRow><TableCell colSpan={4} align="center">No pending volunteers</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 2 && (
        <Card><CardContent>
          <Table size="small">
            <TableHead><TableRow><TableCell>Village</TableCell><TableCell>District</TableCell><TableCell>Urgency</TableCell><TableCell>Status</TableCell><TableCell>Actions</TableCell></TableRow></TableHead>
            <TableBody>
              {floodReports.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.village}</TableCell>
                  <TableCell>{r.district}</TableCell>
                  <TableCell>{r.urgency}</TableCell>
                  <TableCell><Chip size="small" label={r.status} /></TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                      <Button size="small" variant="contained" color="success" onClick={() => updateFlood(r.id, 'ACCEPTED')}>Accept</Button>
                      <Button size="small" variant="contained" onClick={() => updateFlood(r.id, 'RESOLVED')}>Resolve</Button>
                      <Button size="small" color="error" onClick={() => updateFlood(r.id, 'REJECTED')}>Reject</Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {floodReports.length === 0 && (
                <TableRow><TableCell colSpan={5} align="center">No flood reports</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === 3 && (
        <Card><CardContent>
          <Table size="small">
            <TableHead><TableRow><TableCell>Item</TableCell><TableCell>Qty</TableCell><TableCell>Village</TableCell><TableCell>District</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
            <TableBody>
              {reliefHistory.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.itemType}</TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell>{r.village}</TableCell>
                  <TableCell>{r.district}</TableCell>
                  <TableCell>{r.createdAt?.substring(0, 10)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      <Dialog open={reliefOpen} onClose={() => setReliefOpen(false)}>
        <DialogTitle>Record Relief Distribution</DialogTitle>
        <DialogContent>
          <TextField fullWidth select label="Item Type" margin="dense" value={reliefForm.itemType} onChange={(e) => setReliefForm({ ...reliefForm, itemType: e.target.value })}>
            {RELIEF_ITEMS.map((i) => <MenuItem key={i} value={i}>{i.replace('_', ' ')}</MenuItem>)}
          </TextField>
          <TextField fullWidth label="Quantity" type="number" margin="dense" value={reliefForm.quantity} onChange={(e) => setReliefForm({ ...reliefForm, quantity: parseInt(e.target.value, 10) })} />
          <TextField fullWidth label="Village" margin="dense" value={reliefForm.village} onChange={(e) => setReliefForm({ ...reliefForm, village: e.target.value })} />
          <TextField fullWidth label="District" margin="dense" value={reliefForm.district} onChange={(e) => setReliefForm({ ...reliefForm, district: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReliefOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={distribute}>Record</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
