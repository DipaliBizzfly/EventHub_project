import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Icon } from '../../components/ui/Icon';

export const Settings = () => {
  const { user, token, updateUser } = useAuth();
  const { theme, changeTheme } = useTheme();

  const [activeTab, setActiveTab] = useState('profile');
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [mobileNumber, setMobileNumber] = useState(user?.mobile_number || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setMobileNumber(user.mobile_number || '');
    }
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', message: '' });

    try {
      const res = await fetch('/api/users/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ full_name: fullName, mobile_number: mobileNumber })
      });

      if (res.ok) {
        const updated = await res.json();
        updateUser(updated);
        setFeedback({ type: 'success', message: 'Profile updated successfully!' });
      } else {
        const err = await res.json();
        setFeedback({ type: 'error', message: err.error || 'Failed to update profile' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: 'Network error occurred.' });
    } finally {
      setSaving(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'EO';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div>
      {/* Top Header matched to Reference Image */}
      <div className="page-hero-header">
        <div className="page-hero-left">
          <div className="page-hero-icon-box">
            <Icon name="settings" size={24} color="#6e3aec" />
          </div>
          <div>
            <h1 className="page-hero-title">Account Settings</h1>
            <p className="page-hero-desc">
              Manage your profile details, update personal information, and customize your panel appearance.
            </p>
          </div>
        </div>
      </div>

      {feedback.message && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          marginBottom: '20px',
          background: feedback.type === 'success' ? '#ecfdf5' : '#fef2f2',
          border: `1px solid ${feedback.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
          color: feedback.type === 'success' ? '#059669' : '#dc2626',
          fontSize: '0.88rem',
          fontWeight: 600
        }}>
          {feedback.message}
        </div>
      )}

      {/* Requirement 12: Only Profile & Appearance and Notifications tabs remain (Security removed) */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '24px' }}>
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '9px 20px',
            borderRadius: '10px',
            fontFamily: 'inherit',
            fontSize: '0.88rem',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            background: activeTab === 'profile' ? '#6e3aec' : '#ffffff',
            color: activeTab === 'profile' ? '#ffffff' : '#64607d',
            boxShadow: activeTab === 'profile' ? '0 4px 12px rgba(110, 58, 236, 0.25)' : 'none'
          }}
        >
          <span>👤 Profile & Appearance</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('notifications')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '9px 20px',
            borderRadius: '10px',
            fontFamily: 'inherit',
            fontSize: '0.88rem',
            fontWeight: 600,
            cursor: 'pointer',
            border: '1px solid #e5e3ed',
            background: activeTab === 'notifications' ? '#6e3aec' : '#ffffff',
            color: activeTab === 'notifications' ? '#ffffff' : '#64607d'
          }}
        >
          <span>🔔 Notifications</span>
        </button>
      </div>

      {/* Main Profile Information Card matched to Reference Image */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header" style={{ padding: '18px 24px' }}>
          <div>
            <div className="card-title" style={{ fontSize: '1.05rem', fontWeight: 800 }}>Profile Information</div>
            <p className="text-muted" style={{ fontSize: '0.82rem', marginTop: '2px' }}>
              View and update your {user?.role} account details.
            </p>
          </div>
        </div>

        <div className="card-body" style={{ padding: '28px 24px' }}>
          <form onSubmit={handleProfileSubmit}>
            <div style={{ display: 'flex', gap: '32px', alignItems: 'flex-start' }}>
              {/* Left Avatar circle with Camera badge */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '130px' }}>
                <div style={{ position: 'relative' }}>
                  <div style={{
                    width: '84px',
                    height: '84px',
                    borderRadius: '50%',
                    background: '#7c41f5',
                    color: '#ffffff',
                    fontSize: '1.75rem',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 8px 20px rgba(124, 65, 245, 0.25)'
                  }}>
                    {getInitials(user?.full_name)}
                  </div>
                  <div style={{
                    position: 'absolute',
                    bottom: '0',
                    right: '0',
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    background: '#6e3aec',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid #ffffff',
                    fontSize: '0.75rem'
                  }}>
                    📷
                  </div>
                </div>

                <div style={{ marginTop: '12px', textAlign: 'center' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                    {user?.full_name}
                  </div>
                  <div style={{
                    display: 'inline-block',
                    background: '#f3effe',
                    color: '#6e3aec',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '6px',
                    marginTop: '4px',
                    textTransform: 'capitalize'
                  }}>
                    {user?.role} Account
                  </div>
                </div>
              </div>

              {/* Right Form Fields */}
              <div style={{ flex: 1 }}>
                {/* Email (Visible, Not Editable) */}
                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    ✉️ Email Address (Visible, Not Editable)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input 
                      type="email" 
                      className="form-control" 
                      value={user?.email || ''} 
                      disabled 
                      style={{
                        background: '#f8f8fc',
                        border: '1px solid #e4e2ed',
                        color: '#635f7c',
                        cursor: 'not-allowed',
                        paddingRight: '36px',
                        fontWeight: 500
                      }}
                    />
                    <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#8d89a4', fontSize: '0.9rem' }}>
                      🔒
                    </span>
                  </div>
                  <span className="form-hint" style={{ fontSize: '0.76rem', color: '#8d89a4', marginTop: '4px' }}>
                    ⓘ Email address is permanently linked to your account and cannot be modified.
                  </span>
                </div>

                {/* Full Name & Mobile Number in 2 columns */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>
                      👤 Full Name <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required 
                      style={{ fontWeight: 500 }}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>
                      📞 Mobile Number <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <input 
                      type="tel" 
                      className="form-control" 
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="+91-9000000000"
                      required
                      style={{ fontWeight: 500 }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button 
                    type="submit" 
                    className="btn-primary-purple" 
                    disabled={saving}
                    style={{ padding: '10px 24px', fontSize: '0.88rem' }}
                  >
                    {saving ? 'Saving...' : '✓ Save Profile Changes'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Appearance Preferences Card matched to Reference Image */}
      <div className="card">
        <div className="card-header" style={{ padding: '18px 24px' }}>
          <div>
            <div className="card-title" style={{ fontSize: '1.05rem', fontWeight: 800 }}>🎨 Appearance Preferences</div>
            <p className="text-muted" style={{ fontSize: '0.82rem', marginTop: '2px' }}>
              Choose how EventHub looks for you. Your preference will be saved and applied across your panel.
            </p>
          </div>
        </div>

        <div className="card-body" style={{ padding: '24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* Light Mode Box */}
            <div 
              onClick={() => changeTheme('light')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                padding: '16px 20px',
                borderRadius: '12px',
                border: `2px solid ${theme !== 'dark' ? '#6e3aec' : '#e6e4ee'}`,
                background: theme !== 'dark' ? '#faf8fe' : '#ffffff',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: '#fef3c7',
                color: '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.3rem'
              }}>
                ☀️
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-primary)' }}>Light Mode</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>A clean and bright interface.</div>
              </div>
              <div>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  background: theme !== 'dark' ? '#6e3aec' : '#e4e2ed',
                  color: '#ffffff',
                  fontSize: '0.7rem'
                }}>
                  {theme !== 'dark' ? '✓' : ''}
                </span>
              </div>
            </div>

            {/* Dark Mode Box */}
            <div 
              onClick={() => changeTheme('dark')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                padding: '16px 20px',
                borderRadius: '12px',
                border: `2px solid ${theme === 'dark' ? '#6e3aec' : '#e6e4ee'}`,
                background: theme === 'dark' ? '#faf8fe' : '#ffffff',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '10px',
                background: '#1e1b4b',
                color: '#818cf8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.3rem'
              }}>
                🌙
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-primary)' }}>Dark Mode</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>A comfortable view for low-light environments.</div>
              </div>
              <div>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '20px',
                  height: '20px',
                  borderRadius: '50%',
                  background: theme === 'dark' ? '#6e3aec' : '#e4e2ed',
                  color: '#ffffff',
                  fontSize: '0.7rem'
                }}>
                  {theme === 'dark' ? '✓' : ''}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
