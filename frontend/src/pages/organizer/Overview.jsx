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

  useEffect(() => {
    fetchOverview();
  }, [token]);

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
          <div className="card-title">Recent Organizer Actions</div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/organizer/history')}>
            Open full records →
          </button>
        </div>
        <div className="card-body">
          {data.recent_activity.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📝</div>
              <h3>No activity recorded yet</h3>
              <p>Actual recorded actions will appear here once events are created or updated.</p>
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
    </div>
  );
};
