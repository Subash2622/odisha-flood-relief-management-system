/*
 * Subash Chandra Sahoo
 * Software Engineer
 * Odisha Flood Relief & NGO Management System
 * Copyright (c) 2026 Subash Chandra Sahoo. All rights reserved.
 */
import { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box, Card, CardContent, TextField, Button, Typography, Alert, Link, Grid,
  Tooltip, InputAdornment, IconButton,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useForm } from 'react-hook-form';
import { authApi } from '../api/services';
import PageHeader from '../components/common/PageHeader';

const FIELD_RULES = {
  username: 'Letters and numbers only (no spaces or symbols), and must include at least one uppercase letter (e.g. User123).',
  fullName: 'Letters and numbers only (no spaces or symbols), and must include at least one uppercase letter (e.g. Subash1).',
  email: 'Only Gmail addresses are allowed (must end with @gmail.com).',
  password: 'Minimum 8 characters, with letters, numbers, and at least one symbol (e.g. Pass@123).',
  phone: 'Exactly 10 digits only (e.g. 9876543210). No spaces or symbols.',
  address: 'Optional. Enter your address if you want to share it.',
};

const ALPHANUMERIC_WITH_UPPERCASE = /^(?=.*[A-Z])[A-Za-z0-9]+$/;
const GMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@gmail\.com$/i;
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const PHONE_PATTERN = /^\d{10}$/;

function InfoHint({ title }) {
  return (
    <InputAdornment position="end">
      <Tooltip title={title} arrow placement="top">
        <IconButton size="small" tabIndex={-1} edge="end" aria-label="Field requirements">
          <InfoOutlinedIcon fontSize="small" color="action" />
        </IconButton>
      </Tooltip>
    </InputAdornment>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    mode: 'onChange',
    defaultValues: {
      username: '',
      fullName: '',
      email: '',
      password: '',
      phone: '',
      address: '',
    },
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (data) => {
    setError('');
    setLoading(true);
    try {
      await authApi.register({
        username: data.username.trim(),
        fullName: data.fullName.trim(),
        email: data.email.trim().toLowerCase(),
        password: data.password,
        phone: data.phone.trim(),
        address: data.address?.trim() || null,
      });
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (e) {
      const apiMsg = e.response?.data?.message;
      const fieldErrors = e.response?.data?.data;
      if (fieldErrors && typeof fieldErrors === 'object') {
        setError(Object.values(fieldErrors).join(' | ') || apiMsg || 'Registration failed');
      } else {
        setError(apiMsg || e.message || 'Registration failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const onInvalid = () => {
    setError('Please fix the highlighted fields. Hover the (i) icon on each field to see the required rules.');
  };

  return (
    <Box maxWidth={500} mx="auto">
      <PageHeader title="Register" subtitle="Create your account" />
      {error && <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          Registration successful! Redirecting to login...
        </Alert>
      )}
      <Card>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Username"
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.username}
                  helperText={errors.username?.message || ''}
                  InputProps={{ endAdornment: <InfoHint title={FIELD_RULES.username} /> }}
                  {...register('username', {
                    required: 'Username is required',
                    minLength: { value: 3, message: 'Username must be at least 3 characters' },
                    pattern: {
                      value: ALPHANUMERIC_WITH_UPPERCASE,
                      message: 'Only alphanumeric allowed, with at least one uppercase letter',
                    },
                  })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Full Name"
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.fullName}
                  helperText={errors.fullName?.message || ''}
                  InputProps={{ endAdornment: <InfoHint title={FIELD_RULES.fullName} /> }}
                  {...register('fullName', {
                    required: 'Full name is required',
                    minLength: { value: 3, message: 'Full name must be at least 3 characters' },
                    pattern: {
                      value: ALPHANUMERIC_WITH_UPPERCASE,
                      message: 'Only alphanumeric allowed, with at least one uppercase letter',
                    },
                  })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Email"
                  type="email"
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.email}
                  helperText={errors.email?.message || ''}
                  InputProps={{ endAdornment: <InfoHint title={FIELD_RULES.email} /> }}
                  {...register('email', {
                    required: 'Email is required',
                    pattern: {
                      value: GMAIL_PATTERN,
                      message: 'Only @gmail.com email addresses are allowed',
                    },
                  })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Password"
                  type="password"
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.password}
                  helperText={errors.password?.message || ''}
                  InputProps={{ endAdornment: <InfoHint title={FIELD_RULES.password} /> }}
                  {...register('password', {
                    required: 'Password is required',
                    minLength: { value: 8, message: 'Password must be at least 8 characters' },
                    pattern: {
                      value: PASSWORD_PATTERN,
                      message: 'Must include letters, numbers, and at least one symbol',
                    },
                  })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Phone"
                  inputProps={{ maxLength: 10, inputMode: 'numeric', pattern: '[0-9]*' }}
                  InputLabelProps={{ shrink: true }}
                  error={!!errors.phone}
                  helperText={errors.phone?.message || ''}
                  InputProps={{ endAdornment: <InfoHint title={FIELD_RULES.phone} /> }}
                  {...register('phone', {
                    required: 'Phone number is required',
                    pattern: {
                      value: PHONE_PATTERN,
                      message: 'Phone number must be exactly 10 digits',
                    },
                  })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Address"
                  InputLabelProps={{ shrink: true }}
                  InputProps={{ endAdornment: <InfoHint title={FIELD_RULES.address} /> }}
                  {...register('address')}
                />
              </Grid>
              <Grid item xs={12}>
                <Button type="submit" variant="contained" fullWidth size="large" disabled={loading || success}>
                  {loading ? 'Creating account...' : 'Register'}
                </Button>
              </Grid>
            </Grid>
          </form>
          <Typography variant="body2" align="center" sx={{ mt: 2 }}>
            Already have an account? <Link component={RouterLink} to="/login">Login</Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
