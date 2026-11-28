import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Icon } from '../components/ui/Icon';

export const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  // Mode: 'signin' | 'register' | 'forgot_email' | 'forgot_otp' | 'forgot_reset'
  const [mode, setMode] = useState('signin');

  // Sign In / Register Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Forgot Password Fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // General States
  const [demoAccountsOpen, setDemoAccountsOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Handle Sign In Submit
  const handleSignIn = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid credentials. Please try again.');
      }

      login(data.token, data.user);
      if (data.user.role === 'organizer') {
        navigate('/organizer/overview');
      } else {
        navigate('/participant/overview');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle Account Setup / Registration Submit
  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password !== confirmPassword) {
      setError('Confirm Password must match Set Your Password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          confirm_password: confirmPassword,
          full_name: fullName.trim() || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed.');
      }

      // Auto sign in user or switch to login with success message
      login(data.token, data.user);
      navigate('/participant/overview');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 1 & 2: Send OTP
  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setSuccess('');

    if (!forgotEmail || !forgotEmail.trim()) {
      setError('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send verification code.');
      }

      setSuccess('A verification code has been sent to your registered email address.');
      setMode('forgot_otp');
      setResendCooldown(30);

      // Simple countdown for resend
      const interval = setInterval(() => {
        setResendCooldown(prev => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Verify OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!otp || !otp.trim()) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim(), otp: otp.trim() })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid or expired OTP.');
      }

      setSuccess('Code verified! Please create your new password.');
      setMode('forgot_reset');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 4: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!newPassword || !confirmNewPassword) {
      setError('Both password fields are required.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError('New Password and Confirm New Password must match.');
      return;
    }

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail.trim(),
          new_password: newPassword,
          confirm_password: confirmNewPassword
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset password.');
      }

      setSuccess('Your password has been reset successfully. You can now log in using your new password.');
      setMode('signin');
      setEmail(forgotEmail);
      setPassword('');
      setForgotEmail('');
      setOtp('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Demo accounts helper
  const fillOrganizerCredentials = () => {
    setMode('signin');
    setEmail('organizer@eventplatform.com');
    setPassword('Organizer@123');
    setError('');
    setSuccess('');
  };

  const fillParticipantCredentials = (partEmail) => {
    setMode('signin');
    setEmail(partEmail);
    setPassword('Participant@123');
    setError('');
    setSuccess('');
  };

  return (
    <div className="login-page-wrapper">
      <div className="login-glass-box" style={{ maxWidth: '440px' }}>
        {/* Brand Header */}
        <div className="login-brand-hero">
          <div className="login-brand-hero-icon">
            <Icon name="calendar" size={28} color="#6b35e8" />
          </div>
          <h2 className="login-brand-title">EventHub</h2>
          <p className="login-brand-sub">
            {mode === 'signin' && 'Sign in to access your event portal'}
            {mode === 'register' && 'Create your account and set your password'}
            {mode.startsWith('forgot') && 'Reset your account password'}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            borderRadius: '8px',
            padding: '10px 14px',
            fontSize: '0.84rem',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Success Alert */}
        {success && (
          <div style={{
            background: '#ecfdf5',
            border: '1px solid #bbf7d0',
            color: '#059669',
            borderRadius: '8px',
            padding: '10px 14px',
            fontSize: '0.84rem',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>✓</span>
            <span>{success}</span>
          </div>
        )}

        {/* MODE 1: SIGN IN FORM */}
        {mode === 'signin' && (
          <form onSubmit={handleSignIn}>
            <div className="form-group">
              <label className="form-label">
                Email Address <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input 
                type="email" 
                className="form-input" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. organizer@eventplatform.com"
                required 
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="form-label" style={{ margin: 0 }}>
                  Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot_email'); setError(''); setSuccess(''); setForgotEmail(email); }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#6e3aec',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  Forgot Password?
                </button>
              </div>
              
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input 
                  type={showPassword ? 'text' : 'password'} 
                  className="form-input" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  style={{ paddingRight: '44px' }}
                  required 
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#79768e',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '6px',
                    borderRadius: '6px'
                  }}
                >
                  {showPassword ? '👁️' : '🔒'}
                </button>
              </div>
            </div>

            <button 
              type="submit" 
              className="btn-primary-purple" 
              style={{ width: '100%', justifyContent: 'center', marginTop: '16px', padding: '12px 20px', fontSize: '0.92rem' }}
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            {/* Create Account Link */}
            <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Don't have an account?{' '}
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); setSuccess(''); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6e3aec',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                Create Account / Set Your Password
              </button>
            </div>
          </form>
        )}

        {/* MODE 2: USER REGISTRATION / ACCOUNT SETUP */}
        {mode === 'register' && (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label className="form-label">
                Full Name (Optional)
              </label>
              <input 
                type="text" 
                className="form-input" 
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. John Doe"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Email Address <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input 
                type="email" 
                className="form-input" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.email@example.com"
                required 
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Set Your Password <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input 
                  type={showPassword ? 'text' : 'password'} 
                  className="form-input" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create your password (min 6 characters)"
                  style={{ paddingRight: '44px' }}
                  required 
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#79768e',
                    padding: '6px'
                  }}
                >
                  {showPassword ? '👁️' : '🔒'}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                Confirm Your Password <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input 
                  type={showConfirmPassword ? 'text' : 'password'} 
                  className="form-input" 
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-type your password"
                  style={{ paddingRight: '44px' }}
                  required 
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#79768e',
                    padding: '6px'
                  }}
                >
                  {showConfirmPassword ? '👁️' : '🔒'}
                </button>
              </div>
            </div>

            {/* Password Reminder Message (Mandatory) */}
            <div style={{
              background: '#f5f2fd',
              border: '1px solid #eedeff',
              borderRadius: '8px',
              padding: '10px 14px',
              fontSize: '0.78rem',
              color: '#6e3aec',
              lineHeight: 1.45,
              marginBottom: '16px',
              display: 'flex',
              gap: '8px'
            }}>
              <span>💡</span>
              <span>
                <strong>Remember your password!</strong> You'll need it every time you log in to EventHub. This is your personal EventHub password.
              </span>
            </div>

            <button 
              type="submit" 
              className="btn-primary-purple" 
              style={{ width: '100%', justifyContent: 'center', padding: '12px 20px', fontSize: '0.92rem' }}
              disabled={loading}
            >
              {loading ? 'Creating Account...' : 'Complete Account Setup'}
            </button>

            <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '0.82rem' }}>
              <button
                type="button"
                onClick={() => { setMode('signin'); setError(''); setSuccess(''); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6e3aec',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                ← Back to Sign In
              </button>
            </div>
          </form>
        )}

        {/* MODE 3: FORGOT PASSWORD - STEP 1 (ENTER EMAIL) */}
        {mode === 'forgot_email' && (
          <form onSubmit={handleSendOtp}>
            <div style={{ marginBottom: '16px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Enter your registered EventHub email address. We will generate and send a 6-digit verification code.
            </div>

            <div className="form-group">
              <label className="form-label">
                Registered Email Address <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input 
                type="email" 
                className="form-input" 
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="e.g. organizer@eventplatform.com"
                required 
              />
            </div>

            <button 
              type="submit" 
              className="btn-primary-purple" 
              style={{ width: '100%', justifyContent: 'center', marginTop: '10px', padding: '12px 20px', fontSize: '0.92rem' }}
              disabled={loading}
            >
              {loading ? 'Sending Verification Code...' : 'Send OTP'}
            </button>

            <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '0.82rem' }}>
              <button
                type="button"
                onClick={() => { setMode('signin'); setError(''); setSuccess(''); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6e3aec',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                ← Back to Login
              </button>
            </div>
          </form>
        )}

        {/* MODE 4: FORGOT PASSWORD - STEP 2 (VERIFY OTP) */}
        {mode === 'forgot_otp' && (
          <form onSubmit={handleVerifyOtp}>
            <div style={{ marginBottom: '14px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              A 6-digit verification code was sent to <strong>{forgotEmail}</strong>. Valid for 5 minutes.
            </div>

            <div className="form-group">
              <label className="form-label">
                Enter OTP Verification Code <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input 
                type="text" 
                className="form-input" 
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit code"
                maxLength={6}
                style={{ letterSpacing: '4px', fontSize: '1.1rem', textAlign: 'center', fontWeight: 700 }}
                required 
              />
            </div>

            <button 
              type="submit" 
              className="btn-primary-purple" 
              style={{ width: '100%', justifyContent: 'center', marginTop: '10px', padding: '12px 20px', fontSize: '0.92rem' }}
              disabled={loading}
            >
              {loading ? 'Verifying Code...' : 'Verify OTP'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', fontSize: '0.8rem' }}>
              <button
                type="button"
                onClick={() => { setMode('forgot_email'); setError(''); }}
                style={{ background: 'none', border: 'none', color: '#6e3aec', cursor: 'pointer', padding: 0 }}
              >
                Change Email
              </button>

              <button
                type="button"
                onClick={handleSendOtp}
                disabled={resendCooldown > 0 || loading}
                style={{
                  background: 'none',
                  border: 'none',
                  color: resendCooldown > 0 ? 'var(--text-muted)' : '#6e3aec',
                  cursor: resendCooldown > 0 ? 'default' : 'pointer',
                  fontWeight: 600,
                  padding: 0
                }}
              >
                {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}

        {/* MODE 5: FORGOT PASSWORD - STEP 3 (RESET NEW PASSWORD) */}
        {mode === 'forgot_reset' && (
          <form onSubmit={handleResetPassword}>
            <div style={{ marginBottom: '14px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Create a new secure password for <strong>{forgotEmail}</strong>.
            </div>

            <div className="form-group">
              <label className="form-label">
                New Password <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input 
                  type={showNewPassword ? 'text' : 'password'} 
                  className="form-input" 
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min 6 characters)"
                  style={{ paddingRight: '44px' }}
                  required 
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#79768e',
                    padding: '6px'
                  }}
                >
                  {showNewPassword ? '👁️' : '🔒'}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                Confirm New Password <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input 
                  type={showConfirmNewPassword ? 'text' : 'password'} 
                  className="form-input" 
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm new password"
                  style={{ paddingRight: '44px' }}
                  required 
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#79768e',
                    padding: '6px'
                  }}
                >
                  {showConfirmNewPassword ? '👁️' : '🔒'}
                </button>
              </div>
            </div>

            <button 
              type="submit" 
              className="btn-primary-purple" 
              style={{ width: '100%', justifyContent: 'center', marginTop: '10px', padding: '12px 20px', fontSize: '0.92rem' }}
              disabled={loading}
            >
              {loading ? 'Resetting Password...' : 'Reset Password'}
            </button>
          </form>
        )}

        {/* Collapsible Demo Accounts Section (Kept intact and available) */}
        <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #f0edf7' }}>
          <button
            type="button"
            onClick={() => setDemoAccountsOpen(!demoAccountsOpen)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              background: 'transparent',
              border: 'none',
              padding: '6px 12px',
              fontSize: '0.82rem',
              fontWeight: 700,
              color: '#6e3aec',
              cursor: 'pointer',
              borderRadius: '8px',
              transition: 'background 0.15s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = '#f7f5ff'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
          >
            <span>✨ Demo Accounts</span>
            <span style={{ fontSize: '0.72rem', transition: 'transform 0.2s', display: 'inline-block', transform: demoAccountsOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>
              ▼
            </span>
          </button>

          {demoAccountsOpen && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
              <div style={{ textAlign: 'center', marginBottom: '2px' }}>
                <span style={{ fontSize: '0.72rem', color: '#8c88a3', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Select an account to auto-fill
                </span>
              </div>

              {/* Organizer Quick Button */}
              <button 
                type="button" 
                onClick={fillOrganizerCredentials}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#f3effe',
                  color: '#6b35e8',
                  border: '1px solid #dcd2f8',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <span>👑 Event Organizer</span>
                <span style={{ fontSize: '0.72rem', color: '#7c41f5' }}>organizer@eventplatform.com</span>
              </button>

              {/* Participants Quick Buttons */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <button 
                  type="button" 
                  onClick={() => fillParticipantCredentials('participant@eventplatform.com')}
                  style={{
                    background: '#eff6ff',
                    color: '#2563eb',
                    border: '1px solid #bfdbfe',
                    borderRadius: '6px',
                    padding: '8px 10px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>👤 Participant 1</div>
                  <div style={{ fontSize: '0.67rem', color: '#60a5fa', fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>participant@...</div>
                </button>

                <button 
                  type="button" 
                  onClick={() => fillParticipantCredentials('alice@eventplatform.com')}
                  style={{
                    background: '#eff6ff',
                    color: '#2563eb',
                    border: '1px solid #bfdbfe',
                    borderRadius: '6px',
                    padding: '8px 10px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>👤 Participant 2 (Alice)</div>
                  <div style={{ fontSize: '0.67rem', color: '#60a5fa', fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>alice@...</div>
                </button>

                <button 
                  type="button" 
                  onClick={() => fillParticipantCredentials('bob@eventplatform.com')}
                  style={{
                    background: '#eff6ff',
                    color: '#2563eb',
                    border: '1px solid #bfdbfe',
                    borderRadius: '6px',
                    padding: '8px 10px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>👤 Participant 3 (Bob)</div>
                  <div style={{ fontSize: '0.67rem', color: '#60a5fa', fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>bob@...</div>
                </button>

                <button 
                  type="button" 
                  onClick={() => fillParticipantCredentials('charlie@eventplatform.com')}
                  style={{
                    background: '#eff6ff',
                    color: '#2563eb',
                    border: '1px solid #bfdbfe',
                    borderRadius: '6px',
                    padding: '8px 10px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>👤 Participant 4 (Charlie)</div>
                  <div style={{ fontSize: '0.67rem', color: '#60a5fa', fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>charlie@...</div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
