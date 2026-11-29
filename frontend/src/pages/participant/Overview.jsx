import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { KPICard } from '../../components/ui/KPICard';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { formatDate, formatTime, formatDateTime, getRemainingRegistrationTime } from '../../utils/formatters';
import { FilterToolbar } from '../../components/ui/FilterToolbar';
import { CustomSelect } from '../../components/ui/CustomSelect';

export const ParticipantOverview = () => {
  const { token, user } = useAuth();
  const navigate = useNavigate();

  const [kpi, setKpi] = useState({
    my_registrations: 0,
    completed_events: 0,
    cancelled_events: 0,
    missed_events: 0,
  });
  const [loading, setLoading] = useState(true);

  // Open events for dynamic countdown cards on Dashboard
  const [openEvents, setOpenEvents] = useState([]);

  // Active filter for table based on KPI card clicked (Part 3 Section 1.1)
  const [activeFilter, setActiveFilter] = useState('active'); // 'active' | 'completed' | 'cancelled' | 'missed'
  const [registrations, setRegistrations] = useState([]);
  const [tableLoading, setTableLoading] = useState(false);

  // Table-level Search and Status Filter (Requirement 6)
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('date-desc');
  const sortedRegistrations = useMemo(() => [...registrations].sort((left, right) => {
    if (sortBy === 'title-asc') return (left.title || '').localeCompare(right.title || '');
    const order = (left.event_date || '').localeCompare(right.event_date || '');
    return sortBy === 'date-desc' ? -order : order;
  }), [registrations, sortBy]);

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

      // Fetch open events to display registration countdown cards
      const eventsRes = await fetch('/api/participant/events?tab=open', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (eventsRes.ok) {
        const eventsData = await eventsRes.json();
        setOpenEvents(eventsData.events?.slice(0, 3) || []);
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
          color="#A94442"
          bg="var(--accent-light)"
          isActive={activeFilter === 'active'}
          onClick={() => handleCardClick('active')}
        />

        <KPICard 
          title="Completed Events"
          count={kpi.completed_events}
          subtitle="Events attended and completed"
          icon="✅"
          color="#059669"
          bg="var(--status-running-bg)"
          isActive={activeFilter === 'completed'}
          onClick={() => handleCardClick('completed')}
        />

        <KPICard 
          title="Cancelled Events"
          count={kpi.cancelled_events}
          subtitle="Events cancelled by you"
          icon="🚫"
          color="#dc2626"
          bg="var(--status-cancelled-bg)"
          isActive={activeFilter === 'cancelled'}
          onClick={() => handleCardClick('cancelled')}
        />

        <KPICard 
          title="Missed Events"
          count={kpi.missed_events}
          subtitle="Events neither attended nor cancelled"
          icon="⚠️"
          color="#d97706"
          bg="var(--warning-bg)"
          isActive={activeFilter === 'missed'}
          onClick={() => handleCardClick('missed')}
        />
      </div>

      {/* Requirement: Show Remaining Registration Time on Participant Dashboard */}
      {openEvents.length > 0 && (
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                🔥 Registration Closing Soon
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                Review live countdowns and reserve your seats before deadlines close.
              </p>
            </div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/participant/browse')}
              style={{ fontSize: '0.8rem', fontWeight: 600, borderRadius: '8px' }}
            >
              Browse All Events →
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            {openEvents.map(ev => {
              const countdown = getRemainingRegistrationTime(ev.registration_deadline);
              return (
                <div 
                  key={ev.id} 
                  className="card"
                  style={{
                    padding: '16px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                    border: '1px solid var(--border-subtle, #EBD8C8)'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <span className="badge badge-upcoming" style={{ fontSize: '0.72rem' }}>
                        {ev.event_type || 'Session'}
                      </span>
                      {countdown && (
                        <span style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: '#A94442',
                          background: '#F8EDE0',
                          border: '1px solid #EBD8C8',
                          padding: '2px 8px',
                          borderRadius: '8px'
                        }}>
                          ⏱️ {countdown}
                        </span>
                      )}
                    </div>
                    <h4 style={{ fontSize: '0.98rem', fontWeight: 800, marginTop: '8px', marginBottom: '4px', color: 'var(--text-primary)' }}>
                      {ev.title}
                    </h4>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      📍 {ev.venue_name || ev.city} • 📅 {formatDate(ev.event_date)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border-subtle, #EBD8C8)' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#059669' }}>
                      {ev.remaining_seats} seats remaining
                    </span>
                    <button
                      className="btn-primary-purple"
                      onClick={() => navigate('/participant/browse')}
                      style={{ padding: '6px 14px', fontSize: '0.78rem', borderRadius: '8px' }}
                    >
                      Register Now
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <FilterToolbar
        search={searchFilter}
        onSearch={setSearchFilter}
        searchPlaceholder="Search events, venues, or details..."
        activeCount={[searchFilter, statusFilter].filter(Boolean).length}
        onClear={() => { setSearchFilter(''); setStatusFilter(''); }}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { value: 'date-desc', label: 'Date: latest' },
          { value: 'date-asc', label: 'Date: earliest' },
          { value: 'title-asc', label: 'Title: A to Z' }
        ]}
      >
        <div className="filter-popover-grid">
          <label className="filter-field">
            <span>Registration status</span>
            <CustomSelect className="form-control-select" ariaLabel="Registration status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} options={[
              { value: '', label: 'All statuses' }, { value: 'active', label: 'Active only' }, { value: 'cancelled', label: 'Cancelled only' }
            ]} />
          </label>
        </div>
      </FilterToolbar>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">{getFilterLabel()}</div>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
              Showing {registrations.length} record(s)
            </span>
          </div>
        </div>        <div className="card-body" style={{ padding: 0 }}>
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
                  {sortedRegistrations.map(r => {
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
