import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Icon } from '../components/ui/Icon';
import CalendarIllustration from '../eventhub-maroon-calendar.png';

const postAuthJson = async (endpoint, payload) => {
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new Error('Unable to reach the EventHub API. Check that the backend is running on port 3001.');
  }

  const responseText = await response.text();
  if (!responseText.trim()) {
    throw new Error(`The EventHub API returned an empty response (HTTP ${response.status}). Check the backend service.`);
  }

  let data;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error(`The EventHub API returned a non-JSON response (HTTP ${response.status}). Check the backend service.`);
  }

  if (!response.ok) {
    throw new Error(data.error || `The EventHub API request failed (HTTP ${response.status}).`);
  }

  return data;
};

export const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'signin';

  // Mode: 'signin' | 'register' | 'forgot_email' | 'forgot_otp' | 'forgot_reset'
  const [mode, setMode] = useState(initialMode);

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
  const [lightMode, setLightMode] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const getPostAuthPath = (role) => {
    const from = location.state?.from;
    const allowedPrefix = role === 'organizer' ? '/organizer/' : role === 'receptionist' ? '/receptionist/' : '/participant/';
    if (from?.pathname?.startsWith(allowedPrefix)) {
      return `${from.pathname}${from.search || ''}${from.hash || ''}`;
    }
    return role === 'organizer' ? '/organizer/overview' : role === 'receptionist' ? '/receptionist/events' : '/participant/overview';
  };

  // Handle Sign In Submit
  const handleSignIn = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const data = await postAuthJson('/api/auth/login', { email: email.trim(), password });

      login(data.token, data.user);
      navigate(getPostAuthPath(data.user.role), { replace: true });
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

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      const data = await postAuthJson('/api/auth/register', {
          email: email.trim(),
          password,
          confirm_password: confirmPassword,
          full_name: fullName.trim() || undefined
      });

      // Auto sign in user or switch to login with success message
      login(data.token, data.user);
      navigate(getPostAuthPath('participant'), { replace: true });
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
      const data = await postAuthJson('/api/auth/forgot-password/send-otp', { email: forgotEmail.trim() });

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
      const data = await postAuthJson('/api/auth/forgot-password/verify-otp', { email: forgotEmail.trim(), otp: otp.trim() });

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
      const data = await postAuthJson('/api/auth/forgot-password/reset-password', {
          email: forgotEmail.trim(),
          new_password: newPassword,
          confirm_password: confirmNewPassword
      });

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

  return (
    <div className={`login-shell${lightMode ? ' login-light' : ''}${mode === 'register' ? ' login-register' : ''}`}>
      <section className="login-form-panel">
        <header className="auth-brand-row">
          <div className="auth-brand"><span className="auth-brand-icon"><Icon name="calendar" size={34} /></span><span>EventHub</span></div>
          <button className="auth-theme-toggle" type="button" aria-label="Toggle login theme" onClick={() => setLightMode((value) => !value)}><Icon name={lightMode ? 'sun' : 'moon'} size={22} /></button>
        </header>
        <main className="login-form-content">
          <div className="auth-eyebrow">EVENT MANAGEMENT PLATFORM</div>
          <h1 className="auth-form-title">
            {mode === 'signin' && <>Sign in to <span className="auth-heading-accent">EventHub</span></>}
            {mode === 'register' && 'Create Your EventHub Account'}
            {mode.startsWith('forgot') && 'Reset your password'}
          </h1>
          <p className="auth-form-description">
            {mode === 'signin' && 'Use your account to continue and manage your events.'}
            {mode === 'register' && 'Join EventHub and start organizing or exploring events.'}
            {mode.startsWith('forgot') && 'Follow the steps to reset your account password.'}
          </p>

        {/* Error Alert */}
        {error && (
          <div className="auth-feedback auth-error" style={{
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
          <div className="auth-feedback auth-success" style={{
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
          <form className="auth-form" onSubmit={handleSignIn}>
            <div className="form-group">
              <label className="form-label auth-label" htmlFor="signin-email">Email address</label>
              <div className="auth-input-wrap">
              <Icon name="mail" size={23} className="auth-input-icon" />
              <input
                id="signin-email"
                type="email"
                className="form-input auth-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                required
              />
              </div>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="form-label auth-label" htmlFor="signin-password" style={{ margin: 0 }}>
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot_email'); setError(''); setSuccess(''); setForgotEmail(email); }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--auth-accent)',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  Forgot password?
                </button>
              </div>

              <div className="auth-input-wrap">
                <Icon name="lock" size={23} className="auth-input-icon" />
                <input
                  id="signin-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input auth-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
                <button
                  className="auth-password-toggle"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <Icon name={showPassword ? 'eye-off' : 'eye'} size={22} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              <span>{loading ? 'Signing in...' : 'Sign in'}</span>
              {loading ? <span className="auth-spinner" /> : <Icon name="arrow-right" size={24} />}
            </button>

            {/* Create Account Link */}
            <div className="auth-account-link">
              Don't have an account?{' '}
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); setSuccess(''); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--auth-accent)',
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
          <form className="auth-form auth-registration-form" onSubmit={handleRegister}>
            <div className="form-group">
              <label className="form-label auth-label" htmlFor="register-full-name">Full Name <span className="auth-required">*</span></label>
              <div className="auth-input-wrap">
              <Icon name="user" size={23} className="auth-input-icon" />
              <input
                id="register-full-name"
                type="text"
                className="form-input auth-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. John Doe"
                required
              />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label auth-label" htmlFor="register-email">Email Address <span className="auth-required">*</span></label>
              <div className="auth-input-wrap">
              <Icon name="mail" size={23} className="auth-input-icon" />
              <input
                id="register-email"
                type="email"
                className="form-input auth-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.email@example.com"
                required
              />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label auth-label" htmlFor="register-password">Set Your Password <span className="auth-required">*</span></label>
              <div className="auth-input-wrap">
                <Icon name="lock" size={23} className="auth-input-icon" />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input auth-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create your password (min 6 characters)"
                  required
                />
                <button
                  className="auth-password-toggle"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <Icon name={showPassword ? 'eye-off' : 'eye'} size={22} />
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label auth-label" htmlFor="register-confirm-password">Confirm Your Password <span className="auth-required">*</span></label>
              <div className="auth-input-wrap">
                <Icon name="lock" size={23} className="auth-input-icon" />
                <input
                  id="register-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="form-input auth-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-type your password"
                  required
                />
                <button
                  className="auth-password-toggle"
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                  <Icon name={showConfirmPassword ? 'eye-off' : 'eye'} size={22} />
                </button>
              </div>
            </div>


            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              <span>{loading ? 'Creating Account...' : 'Complete Account Setup'}</span>
              {loading ? <span className="auth-spinner" /> : <Icon name="arrow-right" size={24} />}
            </button>

            <div className="auth-account-link">
              Already have an account?{' '}
              <Link to="/login">
                Sign in
              </Link>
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

        </main>
      </section>
      <aside className="login-promo-panel" aria-label="EventHub event management">
        <div className="login-promo-copy">
          {mode === 'register' ? (
            <>
              <h2>Get Started with<br /><span>EventHub</span></h2>
              <p>Create events, manage registrations, and connect with your audience — all in one platform.</p>
            </>
          ) : (
            <>
              <h2>Create, Manage &amp;<br />Join <span>Events Effortlessly</span></h2>
              <p>Organize events, manage registrations, and bring people together — all in one place.</p>
            </>
          )}
        </div>
        <img className="login-calendar-art" src={CalendarIllustration} alt="3D maroon calendar surrounded by participant, ticket, and megaphone icons" />
        {mode === 'register' && (
          <div className="signup-benefits">
            <div><Icon name="calendar" size={33} /><span>Create<br />Events</span></div>
            <div><Icon name="users" size={35} /><span>Manage<br />Registrations</span></div>
            <div><Icon name="chart" size={34} /><span>Grow Your<br />Community</span></div>
          </div>
        )}
      </aside>
    </div>
  );
};
