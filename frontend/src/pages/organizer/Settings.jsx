import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { ProfileAvatar, saveProfileImageLocally } from '../../components/ui/ProfileAvatar';

export const Settings = () => {
  const { user, token, updateUser } = useAuth();
  const { theme, changeTheme } = useTheme();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const requestedTab = queryParams.get('tab');
  const initialTab = ['password', 'appearance'].includes(requestedTab) ? requestedTab : 'profile';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [mobileNumber, setMobileNumber] = useState(user?.mobile_number || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [pendingProfileImage, setPendingProfileImage] = useState('');
  const [profileImageError, setProfileImageError] = useState('');

  // Update Password Form States (Requirement 2)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setMobileNumber(user.mobile_number || '');
    }
  }, [user]);

  useEffect(() => {
    const tab = new URLSearchParams(location.search).get('tab');
    if (tab) setActiveTab(['password', 'appearance'].includes(tab) ? tab : 'profile');
  }, [location.search]);

  const handleProfileImageSelect = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setProfileImageError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfileImageError('Choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileImageError('Choose an image smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPendingProfileImage(String(reader.result || ''));
    reader.onerror = () => setProfileImageError('The selected image could not be read. Please try another file.');
    reader.readAsDataURL(file);
  };

  const handleConfirmProfileImage = () => {
    try {
      saveProfileImageLocally(user?.id, pendingProfileImage);
      setPendingProfileImage('');
      setProfileImageError('');
      setFeedback({ type: 'success', message: 'Profile image saved in this browser.' });
    } catch {
      setProfileImageError('Could not save this image in this browser. Choose a smaller image and try again.');
    }
  };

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

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordFeedback({ type: '', message: '' });

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordFeedback({ type: 'error', message: 'All three password fields are mandatory.' });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({ type: 'error', message: 'Confirm New Password must match New Password.' });
      return;
    }

    if (newPassword.length < 6) {
      setPasswordFeedback({ type: 'error', message: 'New Password must be at least 6 characters long.' });
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordFeedback({ type: 'error', message: 'New Password cannot be the same as your Current Password.' });
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await fetch('/api/users/update-password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_new_password: confirmNewPassword
        })
      });

      const data = await res.json();
      if (res.ok) {
        setPasswordFeedback({ type: 'success', message: 'Your password has been updated successfully.' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      } else {
        setPasswordFeedback({ type: 'error', message: data.error || 'Failed to update password.' });
      }
    } catch (err) {
      setPasswordFeedback({ type: 'error', message: 'Network error occurred. Please try again.' });
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div>
      {/* Top Header matched to Reference Image */}
      <div className="settings-page-header">
        <div>
          <h1 className="page-hero-title">Account Settings</h1>
          <p className="page-hero-desc">Manage your profile, password, and appearance preferences.</p>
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

      {/* Tabs */}
      <div className="settings-tab-list" role="tablist" aria-label="Settings sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          onClick={() => setActiveTab('profile')}
          className={`settings-tab${activeTab === 'profile' ? ' active' : ''}`}
        >
          <span>Profile</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'password'}
          onClick={() => setActiveTab('password')}
          className={`settings-tab${activeTab === 'password' ? ' active' : ''}`}
        >
          <span>Update Password</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'appearance'}
          onClick={() => setActiveTab('appearance')}
          className={`settings-tab${activeTab === 'appearance' ? ' active' : ''}`}
        >
          <span>Appearance</span>
        </button>
      </div>

      {/* Tab: Update Password */}
      {activeTab === 'password' && (
        <div className="card" style={{ marginBottom: '24px' }}>
          <div className="card-header" style={{ padding: '18px 24px' }}>
            <div>
              <div className="card-title" style={{ fontSize: '1.05rem', fontWeight: 800 }}>Update Password</div>
              <p className="text-muted" style={{ fontSize: '0.82rem', marginTop: '2px' }}>
                Ensure your account is using a long, random password to stay secure.
              </p>
            </div>
          </div>

          <div className="card-body" style={{ padding: '24px' }}>
            {passwordFeedback.message && (
              <div style={{
                padding: '12px 16px',
                borderRadius: '10px',
                marginBottom: '20px',
                background: passwordFeedback.type === 'success' ? '#ecfdf5' : '#fef2f2',
                border: `1px solid ${passwordFeedback.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
                color: passwordFeedback.type === 'success' ? '#059669' : '#dc2626',
                fontSize: '0.88rem',
                fontWeight: 600
              }}>
                {passwordFeedback.message}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} style={{ maxWidth: '560px' }}>
              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label className="form-label" style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                  Current Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    className="form-control"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter your current password"
                    style={{ paddingRight: '42px' }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent(!showCurrent)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#956B6B',
                      fontSize: '0.9rem'
                    }}
                  >
                    {showCurrent ? '👁️' : '🔒'}
                  </button>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label className="form-label" style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                  New Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showNew ? 'text' : 'password'}
                    className="form-control"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter a new secure password"
                    style={{ paddingRight: '42px' }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#956B6B',
                      fontSize: '0.9rem'
                    }}
                  >
                    {showNew ? '👁️' : '🔒'}
                  </button>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '22px' }}>
                <label className="form-label" style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                  Confirm New Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    className="form-control"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-type your new password"
                    style={{ paddingRight: '42px' }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#956B6B',
                      fontSize: '0.9rem'
                    }}
                  >
                    {showConfirm ? '👁️' : '🔒'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary-purple"
                disabled={passwordSaving}
                style={{ padding: '10px 24px', fontSize: '0.9rem', fontWeight: 700 }}
              >
                {passwordSaving ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Main Profile Information Card matched to Reference Image */}
      {(activeTab === 'profile' || activeTab === 'appearance') && (
        <>
          {activeTab === 'profile' && <div className="card" style={{ marginBottom: '24px' }}>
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
                <div className="settings-profile-layout" style={{ display: 'flex', gap: '32px', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '130px' }}>
                    <div style={{ position: 'relative' }}>
                      {pendingProfileImage
                        ? <div className="profile-avatar profile-avatar-large" style={{ width: 84, height: 84 }}><img src={pendingProfileImage} alt="Profile image preview" /></div>
                        : <ProfileAvatar user={{ ...user, full_name: fullName }} size={84} />}
                      <div style={{
                        position: 'absolute',
                        bottom: 0,
                        right: 0,
                        width: '26px',
                        height: '26px',
                        borderRadius: '50%',
                        background: '#A94442',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.75rem',
                        border: '2px solid #ffffff'
                      }}>
                        📷
                      </div>
                    </div>
                    <label className="profile-image-upload">
                      {pendingProfileImage ? 'Choose a different image' : 'Upload Profile Image'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleProfileImageSelect} />
                    </label>
                    {pendingProfileImage && (
                      <div className="profile-image-actions">
                        <button type="button" className="btn btn-primary btn-sm" onClick={handleConfirmProfileImage}>Confirm</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setPendingProfileImage(''); setProfileImageError(''); }}>Cancel</button>
                      </div>
                    )}
                    <span className="profile-image-note">JPEG, PNG, or WebP · up to 2 MB · saved in this browser</span>
                    {profileImageError && <span className="profile-image-error" role="alert">{profileImageError}</span>}
                    <div style={{ marginTop: '10px', fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)', textAlign: 'center' }}>
                      {fullName || 'User'}
                    </div>
                    <div style={{
                      marginTop: '4px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: '#A94442',
                      background: '#F8EDE0',
                      padding: '2px 10px',
                      borderRadius: '12px',
                      textTransform: 'capitalize'
                    }}>
                      {user?.role === 'organizer' ? 'Organizer Account' : 'Participant Account'}
                    </div>
                  </div>

                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                        📧 Email Address (Visible, Not Editable)
                      </label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input 
                          type="email" 
                          className="form-control" 
                          value={user?.email || ''} 
                          disabled 
                          style={{
                            background: '#F8EDE0',
                            color: '#550000',
                            fontWeight: 600,
                            border: '1px solid #EBD8C8',
                            cursor: 'not-allowed',
                            paddingRight: '36px'
                          }} 
                        />
                        <span style={{ position: 'absolute', right: '12px', color: '#956B6B', fontSize: '0.85rem' }}>🔒</span>
                      </div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px', display: 'inline-block' }}>
                        ⓘ Email address is permanently linked to your account and cannot be modified.
                      </span>
                    </div>

                    <div className="settings-profile-fields" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                          Full Name <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <input 
                          type="text" 
                          className="form-control" 
                          value={fullName} 
                          onChange={(e) => setFullName(e.target.value)} 
                          required 
                        />
                      </div>

                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                          Mobile Number <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <input 
                          type="text" 
                          className="form-control" 
                          value={mobileNumber} 
                          onChange={(e) => setMobileNumber(e.target.value)} 
                          placeholder="+91-9000000000" 
                          required 
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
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

          }

          {/* Appearance Preferences Card */}
          {activeTab === 'appearance' && <div className="card">
            <div className="card-header" style={{ padding: '18px 24px' }}>
              <div>
                <div className="card-title" style={{ fontSize: '1.05rem', fontWeight: 800 }}>🎨 Appearance Preferences</div>
                <p className="text-muted" style={{ fontSize: '0.82rem', marginTop: '2px' }}>
                  Choose how EventHub looks for you. Your preference will be saved and applied across your panel.
                </p>
              </div>
            </div>

            <div className="card-body" style={{ padding: '24px' }}>
              <div className="settings-appearance-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div 
                  onClick={() => changeTheme('light')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    padding: '16px 20px',
                    borderRadius: '12px',
                    border: `2px solid ${theme !== 'dark' ? '#A94442' : '#EBD8C8'}`,
                    background: theme !== 'dark' ? '#FFF5EB' : '#ffffff',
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
                      background: theme !== 'dark' ? '#A94442' : '#EBD8C8',
                      color: '#ffffff',
                      fontSize: '0.7rem'
                    }}>
                      {theme !== 'dark' ? '✓' : ''}
                    </span>
                  </div>
                </div>

                <div 
                  onClick={() => changeTheme('dark')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    padding: '16px 20px',
                    borderRadius: '12px',
                    border: `2px solid ${theme === 'dark' ? '#A94442' : '#EBD8C8'}`,
                    background: theme === 'dark' ? '#FFF5EB' : '#ffffff',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '10px',
                    background: '#550000',
                    color: '#B85C5C',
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
                      background: theme === 'dark' ? '#A94442' : '#EBD8C8',
                      color: '#ffffff',
                      fontSize: '0.7rem'
                    }}>
                      {theme === 'dark' ? '✓' : ''}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>}
        </>
      )}
    </div>
  );
};
