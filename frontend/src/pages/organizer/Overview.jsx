import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { KPICard } from '../../components/ui/KPICard';

export const OrganizerOverview = () => {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState({
    total_events: 0,
    upcoming_events: 0,
    running_events: 0,
    ended_events: 0,
    cancelled_events: 0,
    recent_activity: []
  });
  const [loading, setLoading] = useState(true);

  // Full Recent Activity Pagination Modal States
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [paginatedActivities, setPaginatedActivities] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [activityLoading, setActivityLoading] = useState(false);

  const fetchOverview = async () => {
    try {
      const res = await fetch('/api/organizer/overview', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error('Error fetching overview', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPaginatedActivities = async (targetPage = 1) => {
    setActivityLoading(true);
    try {
      const res = await fetch(`/api/organizer/activities?page=${targetPage}&limit=10`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setPaginatedActivities(json.activities || []);
        setPage(json.page || 1);
        setTotalPages(json.totalPages || 1);
        setTotalRecords(json.totalRecords || 0);
      }
    } catch (err) {
      console.error('Error fetching paginated activities', err);
    } finally {
      setActivityLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, [token]);

  const openFullRecords = () => {
    setActivityModalOpen(true);
    fetchPaginatedActivities(1);
  };

  if (loading) {
    return (
      <div className="loading-center">
        <div className="spinner" />
        <span>Loading dashboard metrics...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1>Organizer Dashboard</h1>
        <p>Comprehensive overview of platform event statistics, status tracking, and recent activity records.</p>
      </div>

      {/* Five Clickable Cards as per updated Part 1 Section 5 */}
      <div className="kpi-grid">
        <KPICard 
          title="Total Events"
          count={data.total_events}
          subtitle="Total events created to date"
          icon="📋"
          color="#2563eb"
          bg="var(--accent-light)"
          onClick={() => navigate('/organizer/events')}
        />

        <KPICard 
          title="Upcoming Events"
          count={data.upcoming_events}
          subtitle="Count of future upcoming events"
          icon="🚀"
          color="#3b82f6"
          bg="var(--status-upcoming-bg)"
          onClick={() => navigate('/organizer/events?status=upcoming')}
        />

        <KPICard 
          title="Running Events"
          count={data.running_events}
          subtitle="Count of events taking place today/currently"
          icon="⚡"
          color="#059669"
          bg="var(--status-running-bg)"
          onClick={() => navigate('/organizer/events?status=running')}
        />

        <KPICard 
          title="Ended Events"
          count={data.ended_events}
          subtitle="Count of events whose scheduled time has passed"
          icon="🏁"
          color="#6b7280"
          bg="var(--status-ended-bg)"
          onClick={() => navigate('/organizer/history?event_status=ended')}
        />

        <KPICard 
          title="Cancelled Events"
          count={data.cancelled_events}
          subtitle="Count of cancelled events moved to History"
          icon="🚫"
          color="#dc2626"
          bg="#fef2f2"
          onClick={() => navigate('/organizer/history?event_status=cancelled')}
        />

        <KPICard 
          title="Recent Activity"
          count={data.recent_activity.length}
          subtitle="Recent Organizer actions"
          icon="📜"
          color="#0891b2"
          bg="var(--info-bg)"
          onClick={() => navigate('/organizer/history')}
        />
      </div>

      {/* Recent Activity Section */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Recent Activity</div>
          <button className="btn btn-ghost btn-sm" onClick={openFullRecords}>
            Open full records →
          </button>
        </div>
        <div className="card-body">
          {data.recent_activity.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📝</div>
              <h3>No activity recorded yet</h3>
              <p>Actual recorded actions and participant registrations will appear here.</p>
            </div>
          ) : (
            <div className="activity-list">
              {data.recent_activity.map(act => (
                <div key={act.id} className="activity-item">
                  <div className="activity-dot" />
                  <div className="activity-text">
                    <strong>{act.action_type.replace(/_/g, ' ').toUpperCase()}:</strong> {act.description}
                  </div>
                  <div className="activity-time">
                    {new Date(act.created_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Recent Activity Pagination Modal */}
      {activityModalOpen && (
        <div className="modal-overlay" onClick={() => setActivityModalOpen(false)}>
          <div className="modal" style={{ maxWidth: '680px', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>All Platform Activity Records</h3>
                <p className="text-muted" style={{ fontSize: '0.8rem', marginTop: '2px' }}>
                  Showing {paginatedActivities.length} of {totalRecords} total activity log entries.
                </p>
              </div>
              <button className="icon-btn" onClick={() => setActivityModalOpen(false)}>✕</button>
            </div>

            <div className="modal-body" style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
              {activityLoading ? (
                <div className="loading-center" style={{ padding: '40px 0' }}>
                  <div className="spinner" />
                  <span>Loading activity records...</span>
                </div>
              ) : paginatedActivities.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">📝</div>
                  <h3>No activity recorded yet</h3>
                </div>
              ) : (
                <div className="activity-list">
                  {paginatedActivities.map(act => (
                    <div key={act.id} className="activity-item" style={{ padding: '12px 14px', borderRadius: '10px' }}>
                      <div className="activity-dot" />
                      <div className="activity-text" style={{ fontSize: '0.86rem' }}>
                        <strong>{act.action_type.replace(/_/g, ' ').toUpperCase()}:</strong> {act.description}
                      </div>
                      <div className="activity-time" style={{ fontSize: '0.74rem' }}>
                        {new Date(act.created_at).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pagination Controls */}
            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px' }}>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Page <strong>{page}</strong> of <strong>{totalPages}</strong>
              </span>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1 || activityLoading}
                  onClick={() => fetchPaginatedActivities(page - 1)}
                  style={{ borderRadius: '8px' }}
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= totalPages || activityLoading}
                  onClick={() => fetchPaginatedActivities(page + 1)}
                  style={{ borderRadius: '8px' }}
                >
                  Next →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
