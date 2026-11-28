import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Icon } from '../components/ui/Icon';

export const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoAccountsOpen, setDemoAccountsOpen] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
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

  const fillOrganizerCredentials = () => {
    setEmail('organizer@eventplatform.com');
    setPassword('Organizer@123');
    setError('');
  };

  const fillParticipantCredentials = (partEmail) => {
    setEmail(partEmail);
    setPassword('Participant@123');
    setError('');
  };

  return (
    <div className="login-page-wrapper">
      <div className="login-glass-box">
        <div className="login-brand-hero">
          <div className="login-brand-hero-icon">
            <Icon name="calendar" size={28} color="#6b35e8" />
          </div>
          <h2 className="login-brand-title">EventHub</h2>
          <p className="login-brand-sub">
            Sign in to access your event portal
          </p>
        </div>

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

        <form onSubmit={handleSubmit}>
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
            <label className="form-label">
              Password <span style={{ color: '#ef4444' }}>*</span>
            </label>
            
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
                  borderRadius: '6px',
                  transition: 'color 0.15s, background 0.15s'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#6b35e8'; e.currentTarget.style.background = '#f3effe'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = '#79768e'; e.currentTarget.style.background = 'none'; }}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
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
        </form>

        {/* Collapsible Demo Accounts Section (Hidden/Collapsed by default) */}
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
              color: '#6b35e8',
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
