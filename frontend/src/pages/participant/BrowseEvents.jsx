import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { RegistrationModal } from '../../components/RegistrationModal';
import { Icon } from '../../components/ui/Icon';
import { FilterToolbar } from '../../components/ui/FilterToolbar';
import { DateTimePicker } from '../../components/ui/DateTimePicker';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Pagination } from '../../components/ui/Pagination';
import { getUpcomingDeadlineCategory } from '../../utils/eventCategorization';
import { formatDate, formatTime, formatDateTime, calculateDuration, formatCurrency, getRemainingRegistrationTime } from '../../utils/formatters';

export const BrowseEvents = () => {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const locationHook = useLocation();

  const queryParams = new URLSearchParams(locationHook.search);
  const initialSearch = queryParams.get('search') || '';

  const [tab, setTab] = useState('open'); // 'open' | 'upcoming'
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters (Preserved exactly as existing functionality)
  const [search, setSearch] = useState(initialSearch);
  const [location, setLocation] = useState('');
  const [venue, setVenue] = useState('');
  const [eventType, setEventType] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('date-asc');
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [page, setPage] = useState(1);

  useEffect(() => {
    const clock = window.setInterval(() => setCurrentTime(new Date()), 30000);
    return () => window.clearInterval(clock);
  }, []);

  const categorizedEvents = useMemo(
    () => events.filter((event) => getUpcomingDeadlineCategory(event, currentTime) === tab),
    [events, currentTime, tab]
  );
  const filteredEvents = useMemo(() => categorizedEvents.filter(event => !statusFilter || event.status === statusFilter), [categorizedEvents, statusFilter]);
  const sortedEvents = useMemo(() => [...filteredEvents].sort((left, right) => {
    if (sortBy === 'title-asc') return (left.title || '').localeCompare(right.title || '');
    const order = (left.event_date || '').localeCompare(right.event_date || '');
    return sortBy === 'date-desc' ? -order : order;
  }), [filteredEvents, sortBy]);
  const pageSize = 5;
  const currentPage = Math.min(page, Math.max(1, Math.ceil(sortedEvents.length / pageSize)));
  const pageEvents = sortedEvents.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => { setPage(1); }, [tab, search, location, venue, eventType, statusFilter, dateFrom, dateTo, sortBy]);

  // Selected event for registration or full details view
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [locationHook.search]);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab });
      if (search) params.append('search', search);
      if (location) params.append('location', location);
      if (venue) params.append('venue', venue);
      if (eventType) params.append('event_type', eventType);
      if (dateFrom) params.append('date_from', dateFrom);
      if (dateTo) params.append('date_to', dateTo);

      const res = await fetch(`/api/participant/events?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [tab, search, location, venue, eventType, dateFrom, dateTo]);

  const clearFilters = () => {
    setSearch('');
    setLocation('');
    setVenue('');
    setEventType('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
    if (locationHook.search) {
      navigate('/participant/browse');
    }
  };

  const handleApplyFilters = () => {
    fetchEvents();
  };

  const handleRegisterSubmit = async (formData) => {
    const res = await fetch(`/api/participant/events/${selectedEvent.id}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(formData)
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Registration failed.');
    }

    setFeedback({
      type: 'success',
      message: `🎉 Success! You are registered for "${selectedEvent.title}". Check your dashboard for details.`
    });
    setSelectedEvent(null);
    fetchEvents();
  };



  return (
    <div>
      {/* Header with Back Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button 
            className="btn btn-secondary btn-sm"
            onClick={() => navigate(-1)}
            style={{ borderRadius: '8px', padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
            title="Go to previous page"
          >
            ← Back
          </button>
          <div>
            <h1 className="page-hero-title" style={{ fontSize: '1.45rem', fontWeight: 800, margin: 0 }}>
              Browse Events
            </h1>
            <p className="page-hero-desc" style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
              Discover open sessions, review event schedules, and complete your registration.
            </p>
          </div>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert alert-${feedback.type}`} style={{ marginBottom: '18px' }}>
          {feedback.message}
        </div>
      )}

      {/* Tabs: Open for Registration vs All Upcoming Events (Matched to Reference Pill Buttons) */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
        <button 
          onClick={() => { setTab('open'); setSelectedEvent(null); }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 22px',
            borderRadius: '12px',
            fontFamily: 'inherit',
            fontSize: '0.9rem',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            background: tab === 'open' ? '#A94442' : '#ffffff',
            color: tab === 'open' ? '#ffffff' : '#754242',
            boxShadow: tab === 'open' ? '0 4px 14px rgba(169, 68, 66, 0.3)' : '0 1px 3px rgba(0,0,0,0.05)',
            transition: 'all 0.15s ease'
          }}
        >
          <span>👤+</span>
          <span>Open for Registration</span>
        </button>

        <button 
          onClick={() => { setTab('upcoming'); setSelectedEvent(null); }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 22px',
            borderRadius: '12px',
            fontFamily: 'inherit',
            fontSize: '0.9rem',
            fontWeight: 700,
            cursor: 'pointer',
            border: tab === 'upcoming' ? 'none' : '1px solid #EBD8C8',
            background: tab === 'upcoming' ? '#A94442' : '#ffffff',
            color: tab === 'upcoming' ? '#ffffff' : '#754242',
            boxShadow: tab === 'upcoming' ? '0 4px 14px rgba(169, 68, 66, 0.3)' : '0 1px 3px rgba(0,0,0,0.05)',
            transition: 'all 0.15s ease'
          }}
        >
          <span>📅</span>
          <span>All Upcoming Events</span>
        </button>
      </div>

      <FilterToolbar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search event title..."
        activeCount={[search, statusFilter, location, venue, eventType, dateFrom, dateTo].filter(Boolean).length}
        onClear={clearFilters}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { value: 'date-asc', label: 'Date: soonest' },
          { value: 'date-desc', label: 'Date: latest' },
          { value: 'title-asc', label: 'Title: A to Z' }
        ]}
      >
        <div className="filter-popover-grid">
          <label className="filter-field">
            <span>Event status</span>
            <CustomSelect className="form-control-select" ariaLabel="Event status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} options={[
              { value: '', label: 'All available statuses' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'running', label: 'Running' }
            ]} />
          </label>
          <label className="filter-field">
            <span>City or location</span>
            <input className="form-control" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Any location" />
          </label>
          <label className="filter-field">
            <span>Venue</span>
            <input className="form-control" value={venue} onChange={(event) => setVenue(event.target.value)} placeholder="Any venue" />
          </label>
          <label className="filter-field">
            <span>Event type</span>
            <input className="form-control" value={eventType} onChange={(event) => setEventType(event.target.value)} placeholder="Any type" />
          </label>
          <div className="filter-field">
            <span>Date from</span>
            <DateTimePicker name="date_from" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} placeholder="Any date" max={dateTo || undefined} />
          </div>
          <div className="filter-field">
            <span>Date to</span>
            <DateTimePicker name="date_to" value={dateTo} onChange={(event) => setDateTo(event.target.value)} placeholder="Any date" min={dateFrom || undefined} />
          </div>
          <div className="filter-popover-footer">
            <span>{[statusFilter, location, venue, eventType, dateFrom, dateTo].filter(Boolean).length} filters selected</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleApplyFilters}>Apply filters</button>
          </div>
        </div>
      </FilterToolbar>
      {/* Events Grid */}
      {loading ? (
        <div className="loading-center">
          <div className="spinner" />
          <span>Searching available events...</span>
        </div>
      ) : sortedEvents.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔍</div>
          <h3>No events match your criteria</h3>
          <p>Try resetting filters or check back later for newly scheduled sessions.</p>
          {(search || statusFilter || location || venue || eventType || dateFrom || dateTo) && (
            <button className="btn btn-secondary btn-sm" onClick={clearFilters}>
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
          {pageEvents.map(ev => {
            const isDeadlinePassed = new Date() > new Date(ev.registration_deadline);
            const isFull = ev.remaining_seats <= 0;
            const canRegister = !ev.is_already_registered && !isDeadlinePassed && !isFull && ev.status !== 'cancelled' && ev.status !== 'ended';

            return (
              <div 
                key={ev.id} 
                className="card" 
                style={{ display: 'flex', flexDirection: 'column', transition: 'transform 100ms ease, box-shadow 150ms ease' }}
              >
                <div className="card-header" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <h3 style={{ fontSize: '1.0625rem', marginBottom: '4px' }}>{ev.title}</h3>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      {String(ev.event_type || '').trim().toLowerCase() !== 'networking' && (
                        <span className="badge badge-upcoming">{ev.event_type || 'Event'}</span>
                      )}
                      {/* Requirement: Show Remaining Registration Time on Participant Dashboard / Event Cards */}
                      {canRegister && getRemainingRegistrationTime(ev.registration_deadline) && (
                        <span style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: '#A94442',
                          background: '#F8EDE0',
                          border: '1px solid #EBD8C8',
                          padding: '2px 8px',
                          borderRadius: '8px'
                        }}>
                          ⏱️ {getRemainingRegistrationTime(ev.registration_deadline)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.875rem', fontWeight: 700, color: isFull ? 'var(--danger)' : 'var(--success)' }}>
                      {ev.remaining_seats > 1 
                        ? `${ev.remaining_seats} Seats Available` 
                        : ev.remaining_seats === 1 
                        ? 'Only 1 Seat Left' 
                        : 'No Seats Available / Event Full'}
                    </div>
                  </div>
                </div>

                <div className="card-body" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8125rem' }}>
                  <div>📅 <strong>Date:</strong> {formatDate(ev.event_date)}</div>
                  <div>🕒 <strong>Time:</strong> {formatTime(ev.start_time)} - {formatTime(ev.end_time)} ({calculateDuration(ev.start_time, ev.end_time)})</div>
                  <div>📍 <strong>Venue:</strong> {ev.venue_name || 'TBD'} ({ev.city || 'N/A'})</div>
                  
                  {ev.money_collection_enabled ? (
                    <div>💵 <strong>Entry Fee:</strong> {formatCurrency(ev.amount_per_person, ev.currency)}/person <span className="text-muted">(Collected at venue)</span></div>
                  ) : (
                    <div>💵 <strong>Entry Fee:</strong> Free Entry</div>
                  )}

                  <div>⏳ <strong>Deadline:</strong> {formatDateTime(ev.registration_deadline)}</div>

                  {ev.description && (
                    <p style={{ marginTop: '8px', color: 'var(--text-secondary)', lineHeight: 1.4, flex: 1 }}>
                      {ev.description.length > 120 ? `${ev.description.slice(0, 120)}...` : ev.description}
                    </p>
                  )}
                </div>

                <div className="card-header" style={{ borderTop: '1px solid var(--border-color)', borderBottom: 'none', background: 'var(--bg-tertiary)' }}>
                  <button 
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSelectedEvent(ev)}
                  >
                    View Details
                  </button>

                  {ev.is_already_registered ? (
                    <span className="badge badge-active">✓ Already Registered</span>
                  ) : isFull ? (
                    <span className="badge badge-cancelled">Sold Out / No Seats Available</span>
                  ) : isDeadlinePassed ? (
                    <span className="badge badge-ended">Deadline Passed</span>
                  ) : (
                    <button 
                      className="btn btn-primary btn-sm"
                      onClick={() => { setSelectedEvent(ev); setRegisterModalOpen(true); }}
                    >
                      Register Now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {!loading && sortedEvents.length > 0 && <Pagination page={currentPage} totalItems={sortedEvents.length} pageSize={pageSize} onPageChange={setPage} />}

      {/* Requirement 10: Real-Time Available Seats breakdown in Event Details Modal */}
      {selectedEvent && !registerModalOpen && (
        <div className="modal-overlay" onClick={() => setSelectedEvent(null)}>
          <div className="modal" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>{selectedEvent.title}</h3>
              <button className="icon-btn" onClick={() => setSelectedEvent(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '0.88rem' }}>
              
              {/* Display ONLY Available Seats to Participants as required */}
              <div style={{
                background: 'var(--bg-app)',
                padding: '16px 20px',
                borderRadius: '12px',
                border: '1px solid var(--border-input)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    Available Seats
                  </div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: selectedEvent.remaining_seats > 0 ? '#059669' : '#dc2626', marginTop: '2px' }}>
                    {selectedEvent.remaining_seats > 1 
                      ? `${selectedEvent.remaining_seats} Seats Available` 
                      : selectedEvent.remaining_seats === 1 
                      ? 'Only 1 Seat Left' 
                      : 'No Seats Available / Event Full'}
                  </div>
                </div>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '50%',
                  background: selectedEvent.remaining_seats > 0 ? '#ecfdf5' : '#fef2f2',
                  color: selectedEvent.remaining_seats > 0 ? '#059669' : '#dc2626',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.4rem'
                }}>
                  {selectedEvent.remaining_seats > 0 ? '🎟️' : '🚫'}
                </div>
              </div>

              {selectedEvent.description && (
                <div>
                  <strong>Description:</strong>
                  <p style={{ marginTop: '4px', lineHeight: 1.5, color: 'var(--text-secondary)' }}>{selectedEvent.description}</p>
                </div>
              )}

              <div><strong>Date & Time:</strong> {formatDate(selectedEvent.event_date)} from {formatTime(selectedEvent.start_time)} to {formatTime(selectedEvent.end_time)} ({calculateDuration(selectedEvent.start_time, selectedEvent.end_time)})</div>
              <div><strong>Registration Deadline:</strong> {formatDateTime(selectedEvent.registration_deadline)}</div>
              <div><strong>Venue & City:</strong> {selectedEvent.venue_name || 'TBD'} ({selectedEvent.city || 'N/A'})</div>
              <div><strong>Full Address:</strong> {selectedEvent.full_address || 'N/A'}</div>

              {selectedEvent.money_collection_enabled ? (
                <div className="alert alert-warning" style={{ fontSize: '0.8125rem' }}>
                  💵 Entry Fee: {formatCurrency(selectedEvent.amount_per_person, selectedEvent.currency)}/person (Payment collected at the event venue during entry).
                </div>
              ) : (
                <div><strong>Entry Fee:</strong> Free Entry</div>
              )}

              {selectedEvent.cancellation_cutoff_enabled && (
                <p className="text-muted" style={{ fontSize: '0.75rem' }}>
                  ⚠️ Note: Cancellations for this event are blocked within 24 hours of start time.
                </p>
              )}
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedEvent(null)}>
                Close
              </button>
              {!selectedEvent.is_already_registered && selectedEvent.remaining_seats > 0 && new Date() <= new Date(selectedEvent.registration_deadline) && (
                <button 
                  className="btn btn-primary btn-sm"
                  onClick={() => setRegisterModalOpen(true)}
                >
                  Proceed to Register
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Registration Form Modal */}
      <RegistrationModal 
        isOpen={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        event={selectedEvent}
        onSubmit={handleRegisterSubmit}
        user={user}
      />
    </div>
  );
};
