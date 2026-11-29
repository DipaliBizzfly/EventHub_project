import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ProfileAvatar } from '../../components/ui/ProfileAvatar';

export const ReceptionistLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-title">EventHub</div>
          <div className="sidebar-logo-subtitle">Receptionist Panel</div>
        </div>
        <nav className="sidebar-nav" aria-label="Receptionist navigation">
          <div className="nav-label">Main Navigation</div>
          <NavLink to="/receptionist/events" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">▦</span>
            <span>Events</span>
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="user-card">
            <ProfileAvatar user={user} className="user-avatar" size={36} fallback="RE" />
            <div className="user-info">
              <div className="user-name">{user?.full_name}</div>
              <div className="user-role">Receptionist</div>
            </div>
            <button className="icon-btn" type="button" title="Sign out" aria-label="Sign out" onClick={handleLogout}>↪</button>
          </div>
        </div>
      </aside>
      <div className="main-content">
        <header className="topbar"><div className="topbar-title">EventHub Receptionist</div></header>
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  );
};
