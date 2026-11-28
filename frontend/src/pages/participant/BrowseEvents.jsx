import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { RegistrationModal } from '../../components/RegistrationModal';
import { Icon } from '../../components/ui/Icon';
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
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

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

  const popularTypes = [
    { label: 'All Events', type: '', icon: '📋' },
    { label: 'Traditional', type: 'Traditional', icon: '🏮' },
    { label: 'Functional', type: 'Workshop', icon: '👥' },
    { label: 'Educational', type: 'Conference', icon: '🎓' },
    { label: 'Festival', type: 'Festival', icon: '🎉' }
  ];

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
            background: tab === 'open' ? '#6e3aec' : '#ffffff',
            color: tab === 'open' ? '#ffffff' : '#57536e',
            boxShadow: tab === 'open' ? '0 4px 14px rgba(110, 58, 236, 0.3)' : '0 1px 3px rgba(0,0,0,0.05)',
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
            border: tab === 'upcoming' ? 'none' : '1px solid #e7e5ef',
            background: tab === 'upcoming' ? '#6e3aec' : '#ffffff',
            color: tab === 'upcoming' ? '#ffffff' : '#57536e',
            boxShadow: tab === 'upcoming' ? '0 4px 14px rgba(110, 58, 236, 0.3)' : '0 1px 3px rgba(0,0,0,0.05)',
            transition: 'all 0.15s ease'
          }}
        >
          <span>📅</span>
          <span>All Upcoming Events</span>
        </button>
      </div>

      {/* Modern Filter Card matched to Reference Image */}
      <div className="card" style={{ padding: '20px 24px', marginBottom: '20px', borderRadius: '16px' }}>
        {/* Top Header of Filter Card */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.25rem', color: '#6e3aec' }}>🌪️</span>
            <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>Filters</span>
            <span style={{ color: '#d8d5e4' }}>|</span>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Find events that match your interest.
            </span>
          </div>

          <button 
            type="button"
            onClick={clearFilters}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#6e3aec',
              fontSize: '0.86rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>🔄</span> Clear All
          </button>
        </div>

        {/* Filter Inputs Row (1-to-1 visual match with reference) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(200px, 1.8fr) minmax(130px, 1.2fr) minmax(130px, 1.2fr) minmax(130px, 1.2fr) minmax(120px, 1fr) minmax(120px, 1fr) auto',
          gap: '12px',
          alignItems: 'center'
        }}>
          {/* Search title */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--bg-app)',
            border: '1px solid var(--border-input)',
            borderRadius: '10px',
            padding: '8px 14px'
          }}>
            <Icon name="search" size={16} color="#8d89a4" />
            <input 
              type="text" 
              placeholder="Search event title..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '0.85rem',
                color: 'var(--text-primary)',
                width: '100%'
              }}
            />
          </div>

          {/* City / Location */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--bg-app)',
            border: '1px solid var(--border-input)',
            borderRadius: '10px',
            padding: '8px 12px'
          }}>
            <Icon name="map-pin" size={15} color="#8d89a4" />
            <input 
              type="text" 
              placeholder="City / Location" 
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '0.85rem',
                color: 'var(--text-primary)',
                width: '100%'
              }}
            />
          </div>

          {/* Venue Name */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--bg-app)',
            border: '1px solid var(--border-input)',
            borderRadius: '10px',
            padding: '8px 12px'
          }}>
            <span style={{ fontSize: '0.9rem' }}>🏛️</span>
            <input 
              type="text" 
              placeholder="Venue Name" 
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '0.85rem',
                color: 'var(--text-primary)',
                width: '100%'
              }}
            />
          </div>

          {/* Event Type */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--bg-app)',
            border: '1px solid var(--border-input)',
            borderRadius: '10px',
            padding: '8px 12px'
          }}>
            <span style={{ fontSize: '0.9rem' }}>🏷️</span>
            <input 
              type="text" 
              placeholder="Event Type" 
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '0.85rem',
                color: 'var(--text-primary)',
                width: '100%'
              }}
            />
          </div>

          {/* Date From */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            background: 'var(--bg-app)',
            border: '1px solid var(--border-input)',
            borderRadius: '10px',
            padding: '4px 10px'
          }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>From</span>
            <input 
              type="date" 
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '0.78rem',
                color: 'var(--text-primary)'
              }}
            />
          </div>

          {/* Date To */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            background: 'var(--bg-app)',
            border: '1px solid var(--border-input)',
            borderRadius: '10px',
            padding: '4px 10px'
          }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>To</span>
            <input 
              type="date" 
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '0.78rem',
                color: 'var(--text-primary)'
              }}
            />
          </div>

          {/* Apply Filters Button */}
          <button 
            type="button"
            onClick={handleApplyFilters}
            className="btn-primary-purple"
            style={{
              padding: '10px 20px',
              borderRadius: '10px',
              fontSize: '0.86rem',
              fontWeight: 700,
              whiteSpace: 'nowrap'
            }}
          >
            <span>🌪️</span> Apply Filters
          </button>
        </div>
      </div>

      {/* Popular Event Types Bar matched to Reference Image */}
      <div className="card" style={{ padding: '14px 24px', marginBottom: '24px', borderRadius: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '1.2rem', color: '#6e3aec' }}>📚</span>
            <span style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-primary)' }}>Popular Event Types</span>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', flex: 1 }}>
            {popularTypes.map((pt, idx) => {
              const isActive = (pt.type === '' && eventType === '') || (pt.type && eventType.toLowerCase() === pt.type.toLowerCase());
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setEventType(pt.type)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 16px',
                    borderRadius: '10px',
                    border: isActive ? '1px solid #6e3aec' : '1px solid #e7e5ef',
                    background: isActive ? '#f3effe' : '#ffffff',
                    color: isActive ? '#6e3aec' : '#57536e',
                    fontFamily: 'inherit',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>{pt.icon}</span>
                  <span>{pt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Events Grid */}
      {loading ? (
        <div className="loading-center">
          <div className="spinner" />
          <span>Searching available events...</span>
        </div>
      ) : events.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔍</div>
          <h3>No events match your criteria</h3>
          <p>Try resetting filters or check back later for newly scheduled sessions.</p>
          {(search || location || venue || eventType || dateFrom || dateTo) && (
            <button className="btn btn-secondary btn-sm" onClick={clearFilters}>
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
          {events.map(ev => {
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
                      <span className="badge badge-upcoming">{ev.event_type || 'Event'}</span>
                      {/* Requirement: Show Remaining Registration Time on Participant Dashboard / Event Cards */}
                      {canRegister && getRemainingRegistrationTime(ev.registration_deadline) && (
                        <span style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: '#6e3aec',
                          background: '#f3effe',
                          border: '1px solid #e3d7fa',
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
