import React, { useState } from 'react';
import { formatDateTime } from '../utils/formatters';

export const NotificationPanel = ({ 
  isOpen, 
  onClose, 
  notifications = [], 
  unreadCount = 0, 
  onMarkAsRead, 
  onMarkAllAsRead 
}) => {
  if (!isOpen) return null;

  const [visibleCount, setVisibleCount] = useState(5);
  const [showAllModal, setShowAllModal] = useState(false);

  const displayedNotifications = notifications.slice(0, visibleCount);
  const hasMore = notifications.length > visibleCount;

  return (
    <>
      <div 
        className="notif-dropdown"
        style={{
          position: 'absolute',
          top: 'calc(100% + 12px)',
          right: 0,
          width: '360px',
          maxHeight: '480px',
          background: 'var(--bg-card, #ffffff)',
          border: '1px solid var(--border-subtle, #eae8f0)',
          borderRadius: '14px',
          boxShadow: '0 12px 32px rgba(107, 53, 232, 0.12), 0 4px 12px rgba(0,0,0,0.06)',
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div style={{
          padding: '14px 18px',
          borderBottom: '1px solid var(--border-subtle, #eae8f0)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--bg-card, #ffffff)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              Notifications
            </span>
            {unreadCount > 0 && (
              <span style={{
                background: '#6e3aec',
                color: '#ffffff',
                fontSize: '0.72rem',
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: '12px'
              }}>
                {unreadCount} new
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {unreadCount > 0 && (
              <button 
                type="button"
                onClick={onMarkAllAsRead}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6e3aec',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '4px 6px',
                  borderRadius: '6px'
                }}
              >
                Mark all read
              </button>
            )}
            <button 
              type="button" 
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-muted)',
                fontSize: '0.9rem',
                padding: '2px 4px'
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Notification List */}
        <div style={{
          overflowY: 'auto',
          maxHeight: '340px',
          padding: '6px 0'
        }}>
          {notifications.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              <div style={{ fontSize: '1.8rem', marginBottom: '6px' }}>🔔</div>
              <div>No notifications yet</div>
            </div>
          ) : (
            displayedNotifications.map(n => {
              const isUnread = !n.is_read;
              return (
                <div 
                  key={n.id}
                  onClick={() => onMarkAsRead(n.id)}
                  style={{
                    padding: '12px 18px',
                    borderBottom: '1px solid var(--border-subtle, #f5f4f9)',
                    cursor: 'pointer',
                    background: isUnread ? 'var(--primary-purple-light, #f7f4fe)' : 'transparent',
                    transition: 'background 0.15s ease',
                    position: 'relative'
                  }}
                  onMouseEnter={(e) => {
                    if (!isUnread) e.currentTarget.style.background = 'var(--bg-app, #faf9fc)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isUnread) e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{
                      fontSize: '0.84rem',
                      fontWeight: isUnread ? 700 : 600,
                      color: isUnread ? '#4c1d95' : 'var(--text-primary)',
                      lineHeight: 1.3
                    }}>
                      {n.title}
                    </div>
                    {isUnread && (
                      <span style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: '#6e3aec',
                        flexShrink: 0,
                        marginTop: '4px'
                      }} />
                    )}
                  </div>
                  <div style={{
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary, #64748b)',
                    marginTop: '4px',
                    lineHeight: 1.4
                  }}>
                    {n.message}
                  </div>
                  <div style={{
                    fontSize: '0.7rem',
                    color: 'var(--text-muted, #94a3b8)',
                    marginTop: '6px'
                  }}>
                    {formatDateTime(n.created_at)}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer: View More & View All */}
        {notifications.length > 0 && (
          <div style={{
            padding: '10px 18px',
            borderTop: '1px solid var(--border-subtle, #eae8f0)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-card, #ffffff)'
          }}>
            {hasMore ? (
              <button 
                type="button"
                onClick={() => setVisibleCount(prev => prev + 5)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6e3aec',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                + View More
              </button>
            ) : (
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Showing all {notifications.length}
              </span>
            )}

            <button 
              type="button"
              onClick={() => setShowAllModal(true)}
              style={{
                background: 'none',
                border: 'none',
                color: '#6e3aec',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              View All →
            </button>
          </div>
        )}
      </div>

      {/* View All Modal */}
      {showAllModal && (
        <div className="modal-overlay" onClick={() => setShowAllModal(false)} style={{ zIndex: 1100 }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3>All Notifications ({notifications.length})</h3>
              <button className="icon-btn" onClick={() => setShowAllModal(false)}>✕</button>
            </div>
            <div className="modal-body" style={{ overflowY: 'auto', padding: '10px 0' }}>
              {notifications.map(n => (
                <div 
                  key={n.id}
                  onClick={() => onMarkAsRead(n.id)}
                  style={{
                    padding: '14px 20px',
                    borderBottom: '1px solid var(--border-subtle, #eae8f0)',
                    cursor: 'pointer',
                    background: !n.is_read ? 'var(--primary-purple-light, #f7f4fe)' : 'transparent'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontWeight: !n.is_read ? 700 : 600, fontSize: '0.88rem' }}>
                      {n.title}
                    </div>
                    {!n.is_read && (
                      <span style={{ fontSize: '0.7rem', color: '#6e3aec', fontWeight: 700 }}>Unread</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {n.message}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                    {formatDateTime(n.created_at)}
                  </div>
                </div>
              ))}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-sm" onClick={() => setShowAllModal(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
