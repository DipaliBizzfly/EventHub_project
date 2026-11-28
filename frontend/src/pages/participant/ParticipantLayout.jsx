import React, { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { NotificationPanel } from '../../components/NotificationPanel';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Icon } from '../../components/ui/Icon';

export const ParticipantLayout = () => {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [globalSearch, setGlobalSearch] = useState('');

  // Profile dropdown & Logout confirmation modal
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setProfileDropdownOpen(false);
    setLogoutModalOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  const handleGlobalSearch = (e) => {
    if (e.key === 'Enter') {
      if (globalSearch.trim()) {
        navigate(`/participant/browse?search=${encodeURIComponent(globalSearch.trim())}`);
      }
    }
  };

  const loadData = async () => {
    if (!token) return;
    try {
      const notifRes = await fetch('/api/participant/notifications', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (notifRes.ok) {
        const notifData = await notifRes.json();
        setNotifications(notifData.notifications || []);
        setUnreadCount(notifData.unread_count || 0);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [token]);

  const handleMarkAsRead = async (id) => {
    try {
      await fetch(`/api/participant/notifications/${id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await fetch('/api/participant/notifications/read-all', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="app-layout">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-title">EventHub</div>
          <div className="sidebar-logo-subtitle">Participant Panel</div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-label">Main Navigation</div>
          <NavLink to="/participant/overview" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">📊</span>
            <span>Overview</span>
          </NavLink>
          <NavLink to="/participant/browse" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">🔍</span>
            <span>Browse Events</span>
          </NavLink>
          <NavLink to="/participant/history" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">🕒</span>
            <span>History</span>
          </NavLink>
          <NavLink to="/participant/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">⚙️</span>
            <span>Settings</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-card" onClick={() => navigate('/participant/settings')}>
            <div className="user-avatar">{user?.full_name?.charAt(0) || 'P'}</div>
            <div className="user-info">
              <div className="user-name">{user?.full_name}</div>
              <div className="user-role">{user?.role}</div>
            </div>
            <button 
              className="icon-btn" 
              title="Logout"
              onClick={(e) => { e.stopPropagation(); logout(); navigate('/login'); }}
            >
              🚪
            </button>
          </div>
        </div>
      </aside>

      {/* Main Area */}
      <div className="main-content">
        {/* Topbar: with working Global Search bar */}
        <header className="topbar">
          <div className="topbar-title">EventHub</div>

          {/* Requirement 3: Global Search for Participants */}
          <div style={{ flex: 1, maxWidth: '420px', margin: '0 24px', position: 'relative' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: '#f7f6fb',
              border: '1px solid #e2e0ea',
              borderRadius: '10px',
              padding: '7px 14px'
            }}>
              <Icon name="search" size={16} color="#8d89a4" />
              <input 
                type="text" 
                placeholder="Search events, topics... (Press Enter)" 
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={handleGlobalSearch}
                style={{
                  border: 'none',
                  background: 'transparent',
                  outline: 'none',
                  fontSize: '0.85rem',
                  color: 'var(--text-primary)',
                  width: '100%',
                  fontFamily: 'inherit'
                }}
              />
              <span style={{ fontSize: '0.68rem', color: '#8d89a4', border: '1px solid #dcd9e7', borderRadius: '4px', padding: '1px 5px' }}>
                Ctrl + K
              </span>
            </div>
          </div>

          <div style={{ flex: 1 }} />

          <div className="topbar-actions" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '14px' }}>
            {/* Notification Bell (Immediately to the left of User Profile) */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="icon-btn"
                title="Participant Notifications"
                onClick={() => setNotifOpen(!notifOpen)}
                style={{
                  position: 'relative',
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: notifOpen ? 'var(--primary-purple-light, #f3effe)' : '#f7f6fb',
                  border: '1px solid #e2e0ea',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: '1rem',
                  color: '#2563eb',
                  transition: 'all 0.15s ease'
                }}
              >
                🔔
                {unreadCount > 0 && (
                  <span style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    background: '#dc2626',
                    color: '#ffffff',
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid #ffffff'
                  }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <NotificationPanel 
                isOpen={notifOpen}
                onClose={() => setNotifOpen(false)}
                notifications={notifications}
                unreadCount={unreadCount}
                onMarkAsRead={handleMarkAsRead}
                onMarkAllAsRead={handleMarkAllRead}
              />
            </div>

            {/* Enhanced User Profile in Header with Dropdown */}
            <div 
              ref={dropdownRef}
              style={{ position: 'relative' }}
            >
              <div 
                className="header-user-profile"
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  cursor: 'pointer',
                  padding: '4px 8px',
                  borderRadius: '8px',
                  userSelect: 'none'
                }}
              >
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: '#2563eb',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.88rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {user?.full_name ? user.full_name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase() : 'PA'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                    {user?.full_name || 'Participant'}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                    {user?.role || 'Participant'}
                  </span>
                </div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {profileDropdownOpen ? '▲' : '▼'}
                </span>
              </div>

              {/* Profile Dropdown Menu */}
              {profileDropdownOpen && (
                <div style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  width: '210px',
                  background: 'var(--bg-card, #ffffff)',
                  border: '1px solid var(--border-subtle, #eae8f0)',
                  borderRadius: '12px',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                  zIndex: 50,
                  overflow: 'hidden',
                  padding: '6px'
                }}>
                  <div 
                    onClick={() => { setProfileDropdownOpen(false); navigate('/participant/settings'); }}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--primary-purple-light, #f3effe)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <span>👤</span>
                    <span>My Profile</span>
                  </div>

                  <div 
                    onClick={() => { setProfileDropdownOpen(false); navigate('/participant/settings?tab=password'); }}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--primary-purple-light, #f3effe)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <span>🔒</span>
                    <span>Update Password</span>
                  </div>

                  <div 
                    onClick={() => { setProfileDropdownOpen(false); navigate('/participant/settings'); }}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'var(--primary-purple-light, #f3effe)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <span>⚙️</span>
                    <span>Account Settings</span>
                  </div>

                  <div style={{ height: '1px', background: 'var(--border-subtle, #eae8f0)', margin: '4px 6px' }} />

                  <div 
                    onClick={() => { setProfileDropdownOpen(false); setLogoutModalOpen(true); }}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      color: '#dc2626',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#fef2f2'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <span>🚪</span>
                    <span>Sign Out</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>

      {/* Sign Out Confirmation Modal */}
      <ConfirmDialog 
        isOpen={logoutModalOpen}
        title="Confirm Sign Out"
        message="Are you sure you want to sign out of EventHub?"
        confirmText="Sign Out"
        cancelText="Cancel"
        isDestructive={true}
        onConfirm={handleLogout}
        onCancel={() => setLogoutModalOpen(false)}
      />
    </div>
  );
};
