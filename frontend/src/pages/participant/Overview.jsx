import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { KPICard } from '../../components/ui/KPICard';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { formatDate, formatTime, formatDateTime, calculateDuration, formatCurrency, getRemainingRegistrationTime } from '../../utils/formatters';
import { FilterToolbar } from '../../components/ui/FilterToolbar';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Pagination } from '../../components/ui/Pagination';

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
  const [page, setPage] = useState(1);
  const sortedRegistrations = useMemo(() => [...registrations].sort((left, right) => {
    if (sortBy === 'title-asc') return (left.title || '').localeCompare(right.title || '');
    const order = (left.event_date || '').localeCompare(right.event_date || '');
    return sortBy === 'date-desc' ? -order : order;
  }), [registrations, sortBy]);
  const pageSize = 5;
  const currentPage = Math.min(page, Math.max(1, Math.ceil(sortedRegistrations.length / pageSize)));
  const pageRegistrations = sortedRegistrations.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => { setPage(1); }, [activeFilter, searchFilter, statusFilter, sortBy]);

  // Cancellation Modal State (Part 3 Section 5)
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedReg, setSelectedReg] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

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

  const handleViewDetails = async (registration) => {
    setDetailsLoading(true);
    setDetailsError('');
    setSelectedEvent(null);
    try {
      const res = await fetch(`/api/participant/events/${registration.event_id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load event details.');
      setSelectedEvent(data.event);
    } catch (err) {
      setDetailsError(err.message || 'Could not load event details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const openCancelDialog = (registration) => {
    setSelectedReg(registration);
    setFeedback({ type: '', message: '' });
    setCancelModalOpen(true);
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
          title="Cancelled Events by You"
          count={kpi.cancelled_events}
          subtitle="Events you cancelled after registering."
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
              {registrations.length} matching record(s)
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
                    {activeFilter === 'active' && <th>Actions</th>}
                    {activeFilter === 'cancelled' && <th>Cancelled At</th>}
                  </tr>
                </thead>
                <tbody>
                  {pageRegistrations.map(r => {
                    const isEventCancelled = r.event_status === 'cancelled';
                    const isRegCancelled = r.registration_status === 'cancelled';
                    const isCancelled = isEventCancelled || isRegCancelled;
                      const now = currentTime;
                      const scheduledEnd = new Date(r.event_end_at).getTime();
                      const scheduledStart = new Date(r.event_start_at).getTime();
                      const registrationDeadline = new Date(r.registration_deadline).getTime();
                      const cancellationEligible = r.registration_status === 'active'
                        && !['ended', 'cancelled'].includes(r.event_status)
                        && Number.isFinite(scheduledEnd) && scheduledEnd > now
                        && Number.isFinite(registrationDeadline) && registrationDeadline >= now
                        && (!r.cancellation_cutoff_enabled
                          || (Number.isFinite(scheduledStart) && scheduledStart - now >= 24 * 60 * 60 * 1000));

                    return (
                      <tr key={r.registration_id} className={isCancelled ? 'badge-row-cancelled' : ''}>
                        <td style={{ fontWeight: 600 }}>
                          <div>{r.title}</div>
                          {isEventCancelled && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 500, display: 'inline-block', marginTop: '2px' }}>
                              ⚠️ Cancelled by Organizer
                            </span>
                          )}
                          {isRegCancelled && (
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
                        {activeFilter === 'cancelled' && <td>{formatDateTime(r.cancelled_at)}</td>}
                        {activeFilter === 'active' && (
                          <td>
                            {r.registration_status === 'active' ? (
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleViewDetails(r)}>
                                  View Details
                                </button>
                              {cancellationEligible && (
                                <button type="button" className="btn btn-danger btn-sm" onClick={() => openCancelDialog(r)}>
                                  Cancel Registration
                                </button>
                              )}
                              </div>
                            ) : <span className="text-muted">—</span>}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {!tableLoading && <Pagination page={currentPage} totalItems={sortedRegistrations.length} pageSize={pageSize} onPageChange={setPage} />}
      </div>

      {/* Confirmation Dialog for Cancellation (Part 3 Section 5.3 step 3) */}
      <ConfirmDialog 
        isOpen={cancelModalOpen}
        title="Cancel Registration"
        message={`Event: ${selectedReg?.title || ''}. Are you sure you want to cancel your registration for this event?`}
        confirmText="Yes, Cancel Registration"
        cancelText="Keep Registration"
        isDestructive={true}
        onConfirm={handleConfirmCancel}
        onCancel={() => { setCancelModalOpen(false); setSelectedReg(null); }}
        loading={actionLoading}
      />

      {(detailsLoading || detailsError || selectedEvent) && (
        <div className="modal-overlay" onClick={() => { setSelectedEvent(null); setDetailsError(''); }}>
          <div className="modal" style={{ maxWidth: '640px' }} onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>{selectedEvent?.title || (detailsLoading ? 'Loading event details…' : 'Event details')}</h3>
              <button type="button" className="icon-btn" aria-label="Close event details" onClick={() => { setSelectedEvent(null); setDetailsError(''); }}>×</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.88rem' }}>
              {detailsLoading ? <div className="loading-center"><div className="spinner spinner-sm" /><span>Loading event details...</span></div> : detailsError ? (
                <div className="alert alert-error">{detailsError}</div>
              ) : selectedEvent && <>
                <div><strong>Description:</strong><p style={{ marginTop: '4px', lineHeight: 1.5, color: 'var(--text-secondary)' }}>{selectedEvent.description || 'No event description has been added.'}</p></div>
                <div><strong>Event date:</strong> {formatDate(selectedEvent.event_date)}</div>
                <div><strong>Start and end:</strong> {formatTime(selectedEvent.start_time)} – {formatTime(selectedEvent.end_time)} ({calculateDuration(selectedEvent.start_time, selectedEvent.end_time)})</div>
                <div><strong>Venue:</strong> {selectedEvent.venue_name || 'Not specified'}</div>
                <div><strong>City:</strong> {selectedEvent.city || 'Not specified'}</div>
                <div><strong>Location / address:</strong> {selectedEvent.full_address || selectedEvent.location || 'Not specified'}</div>
                <div><strong>Event type:</strong> {selectedEvent.event_type || 'General'}</div>
                <div><strong>Registration capacity:</strong> {selectedEvent.capacity}</div>
                <div><strong>Available seats:</strong> {Math.max(0, Number(selectedEvent.remaining_seats ?? selectedEvent.capacity - selectedEvent.active_registrations))}</div>
                <div><strong>Registration deadline:</strong> {formatDateTime(selectedEvent.registration_deadline)}</div>
                <div><strong>Entry fee:</strong> {selectedEvent.money_collection_enabled ? `${formatCurrency(selectedEvent.amount_per_person, selectedEvent.currency)} per person` : 'Free entry'}</div>
                {selectedEvent.cancellation_cutoff_enabled && <p className="text-muted" style={{ fontSize: '0.75rem' }}>Cancellations are blocked within 24 hours of the event start time.</p>}
              </>}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSelectedEvent(null); setDetailsError(''); }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
