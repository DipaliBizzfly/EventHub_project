import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { KPICard } from '../../components/ui/KPICard';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { formatDate, formatTime, formatDateTime } from '../../utils/formatters';

export const ParticipantOverview = () => {
  const { token, user } = useAuth();

  const [kpi, setKpi] = useState({
    my_registrations: 0,
    completed_events: 0,
    cancelled_events: 0,
    missed_events: 0,
  });
  const [loading, setLoading] = useState(true);

  // Active filter for table based on KPI card clicked (Part 3 Section 1.1)
  const [activeFilter, setActiveFilter] = useState('active'); // 'active' | 'completed' | 'cancelled' | 'missed'
  const [registrations, setRegistrations] = useState([]);
  const [tableLoading, setTableLoading] = useState(false);

  // Table-level Search and Status Filter (Requirement 6)
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Cancellation Modal State (Part 3 Section 5)
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedReg, setSelectedReg] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const fetchKPI = async () => {
    try {
      const res = await fetch('/api/participant/overview', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setKpi(json);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRegistrations = async () => {
    setTableLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeFilter) params.append('filter', activeFilter);
      if (searchFilter) params.append('search', searchFilter);
      if (statusFilter) params.append('status', statusFilter);

      const res = await fetch(`/api/participant/my-registrations?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setRegistrations(json.registrations || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setTableLoading(false);
    }
  };

  useEffect(() => {
    fetchKPI();
  }, [token]);

  useEffect(() => {
    fetchRegistrations();
  }, [activeFilter, searchFilter, statusFilter, token]);

  const handleCardClick = (filterType) => {
    setActiveFilter(filterType);
    setStatusFilter('');
    setSearchFilter('');
  };

  // Participant Cancellation Flow (Section 5.3)
  const handleConfirmCancel = async () => {
    if (!selectedReg) return;
    setActionLoading(true);
    setFeedback({ type: '', message: '' });

    try {
      const res = await fetch(`/api/participant/registrations/${selectedReg.registration_id}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Cancellation failed.');
      }

      setFeedback({ type: 'success', message: data.message });
      setCancelModalOpen(false);
      setSelectedReg(null);
      await fetchKPI();
      await fetchRegistrations(activeFilter);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
      setCancelModalOpen(false);
    } finally {
      setActionLoading(false);
    }
  };

  const getFilterLabel = () => {
    switch (activeFilter) {
      case 'active': return 'My Active Registrations';
      case 'completed': return 'Completed / Attended Events';
      case 'cancelled': return 'Cancelled Registrations';
      case 'missed': return 'Missed Events';
      default: return 'Registrations';
    }
  };

  if (loading) {
    return (
      <div className="loading-center">
        <div className="spinner" />
        <span>Loading participant metrics...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1>Welcome, {user?.full_name || 'Participant'}</h1>
        <p>Your registrations summary, attendance history, and cancellation management.</p>
      </div>

      {feedback.message && (
        <div className={`alert alert-${feedback.type}`}>
          {feedback.message}
        </div>
      )}

      {/* 4 Clickable KPI Cards (Part 3 Section 1.1) */}
      <div className="kpi-grid">
        <KPICard 
          title="My Registrations"
          count={kpi.my_registrations}
          subtitle="Click to view active registrations"
          icon="🎫"
          color="#2563eb"
          bg="var(--accent-light)"
          onClick={() => handleCardClick('active')}
        />

        <KPICard 
          title="Completed Events"
          count={kpi.completed_events}
          subtitle="Events attended and completed"
          icon="✅"
          color="#059669"
          bg="var(--status-running-bg)"
          onClick={() => handleCardClick('completed')}
        />

        <KPICard 
          title="Cancelled Events"
          count={kpi.cancelled_events}
          subtitle="Events cancelled by you"
          icon="🚫"
          color="#dc2626"
          bg="var(--status-cancelled-bg)"
          onClick={() => handleCardClick('cancelled')}
        />

        <KPICard 
          title="Missed Events"
          count={kpi.missed_events}
          subtitle="Events neither attended nor cancelled"
          icon="⚠️"
          color="#d97706"
          bg="var(--warning-bg)"
          onClick={() => handleCardClick('missed')}
        />
      </div>

      {/* Dynamic Detail List Corresponding to Selected KPI Card */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div className="card-title">{getFilterLabel()}</div>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
              Showing {registrations.length} record(s)
            </span>
          </div>

          {/* Useful Filters (Section 6) */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input 
              type="text" 
              className="form-control" 
              style={{ width: '180px', padding: '6px 10px', fontSize: '0.8125rem' }} 
              placeholder="Search event or venue..." 
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
            />
            <select
              className="form-control"
              style={{ width: '150px', padding: '6px 10px', fontSize: '0.8125rem' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="cancelled">Cancelled Only</option>
            </select>
            {(searchFilter || statusFilter) && (
              <button 
                className="btn btn-ghost btn-sm" 
                style={{ fontSize: '0.75rem' }}
                onClick={() => { setSearchFilter(''); setStatusFilter(''); }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="card-body" style={{ padding: 0 }}>
          {tableLoading ? (
            <div className="loading-center">
              <div className="spinner" />
              <span>Updating list...</span>
            </div>
          ) : registrations.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📋</div>
              <h3>No records found</h3>
              <p>No event registrations currently match the selected "{activeFilter}" filter category.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th>Event Name</th>
                    <th>Date & Time</th>
                    <th>Location</th>
                    <th>Registered At</th>
                  </tr>
                </thead>
                <tbody>
                  {registrations.map(r => {
                    const isEventCancelled = r.event_status === 'cancelled';
                    const isRegCancelled = r.registration_status === 'cancelled';
                    const isCancelled = isEventCancelled || isRegCancelled;

                    return (
                      <tr key={r.registration_id} className={isCancelled ? 'badge-row-cancelled' : ''}>
                        <td style={{ fontWeight: 600 }}>
                          <div>{r.title}</div>
                          {isEventCancelled && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 500, display: 'inline-block', marginTop: '2px' }}>
                              ⚠️ Cancelled by Organizer
                            </span>
                          )}
                          {!isEventCancelled && isRegCancelled && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 500, display: 'inline-block', marginTop: '2px' }}>
                              🚫 Registration Cancelled
                            </span>
                          )}
                        </td>
                        <td>
                          {formatDate(r.event_date)} ({formatTime(r.start_time)} - {formatTime(r.end_time)})
                        </td>
                        <td>{r.venue_name || r.city || 'TBD'}</td>
                        <td>{formatDateTime(r.registered_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialog for Cancellation (Part 3 Section 5.3 step 3) */}
      <ConfirmDialog 
        isOpen={cancelModalOpen}
        title="Confirm Registration Cancellation"
        message={`Are you sure you want to cancel your registration for "${selectedReg?.title}"? This will release your seat back to the available pool.`}
        confirmText="Confirm Cancellation"
        cancelText="Go Back"
        isDestructive={true}
        onConfirm={handleConfirmCancel}
        onCancel={() => { setCancelModalOpen(false); setSelectedReg(null); }}
        loading={actionLoading}
      />
    </div>
  );
};
