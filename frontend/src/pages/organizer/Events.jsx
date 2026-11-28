import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { EventFormModal } from '../../components/EventFormModal';
import { Icon } from '../../components/ui/Icon';
import { formatDate, formatTime } from '../../utils/formatters';

export const OrganizerEvents = () => {
  const { token } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const queryParams = new URLSearchParams(location.search);
  const initialStatus = queryParams.get('status') || '';
  const initialSearch = queryParams.get('search') || '';

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Filters (Section 1.2: Status, Title, Date/Date range, Location, Event Type)
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [searchFilter, setSearchFilter] = useState(initialSearch);
  const [locationFilter, setLocationFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (searchFilter) params.append('search', searchFilter);
      if (locationFilter) params.append('location', locationFilter);
      if (typeFilter) params.append('event_type', typeFilter);
      if (dateFrom) params.append('date_from', dateFrom);
      if (dateTo) params.append('date_to', dateTo);

      const res = await fetch(`/api/organizer/events?${params.toString()}`, {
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
    setStatusFilter(initialStatus);
    setSearchFilter(initialSearch);
  }, [location.search]);

  useEffect(() => {
    fetchEvents();
  }, [statusFilter, searchFilter, locationFilter, typeFilter, dateFrom, dateTo]);

  const clearFilters = () => {
    setStatusFilter('');
    setSearchFilter('');
    setLocationFilter('');
    setTypeFilter('');
    setDateFrom('');
    setDateTo('');
    navigate('/organizer/events');
  };

  const handleCreateEvent = async (formData) => {
    const res = await fetch('/api/organizer/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(formData)
    });

    const contentType = res.headers.get('content-type');
    let data;
    if (contentType && contentType.includes('application/json')) {
      data = await res.json();
    } else {
      const text = await res.text();
      console.error('Non-JSON response from server:', text);
      throw new Error(`Server returned unexpected response (${res.status} ${res.statusText}).`);
    }

    if (!res.ok) {
      throw new Error(data?.error || 'Failed to create event.');
    }

    await fetchEvents();
    navigate(`/organizer/events/${data.event.id}`);
  };

  return (
    <div>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
        marginBottom: '24px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'var(--primary-purple-light, #f3effe)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Icon name="calendar" size={24} color="#6e3aec" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.3px' }}>
              Events Module
            </h1>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
              Find, inspect, and manage all events created across their lifecycle.
            </p>
          </div>
        </div>

        <button 
          className="btn-primary-purple"
          onClick={() => setCreateModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 20px',
            borderRadius: '10px',
            fontWeight: 700,
            fontSize: '0.88rem',
            boxShadow: '0 4px 14px rgba(110, 58, 236, 0.25)',
            whiteSpace: 'nowrap'
          }}
        >
          <span>➕</span> Create Event
        </button>
      </div>

      {/* Redesigned Filters Card strictly matching reference image */}
      <div className="card" style={{ padding: '20px 24px', marginBottom: '22px', borderRadius: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.2rem', color: '#6e3aec' }}>🌪️</span>
            <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>Filters</span>
            <span style={{ color: '#d8d5e4' }}>|</span>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Filter and find events quickly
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
            <span>🔄</span> Clear Filters
          </button>
        </div>

        {/* Inputs row matching reference design */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(200px, 1.8fr) minmax(130px, 1.2fr) minmax(130px, 1.2fr) minmax(130px, 1.2fr) minmax(120px, 1fr) minmax(120px, 1fr) auto',
          gap: '12px',
          alignItems: 'center'
        }}>
          {/* Search event title */}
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
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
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

          {/* All Statuses Dropdown */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--bg-app)',
            border: '1px solid var(--border-input)',
            borderRadius: '10px',
            padding: '8px 12px'
          }}>
            <span style={{ fontSize: '0.9rem' }}>📚</span>
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="custom-select-clean"
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                fontFamily: 'inherit',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: 'var(--text-primary)',
                width: '100%',
                cursor: 'pointer'
              }}
            >
              <option value="">All Statuses</option>
              <option value="upcoming">Upcoming</option>
              <option value="running">Running</option>
              <option value="ended">Ended</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Location / City */}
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
              placeholder="Location / City" 
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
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
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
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
            onClick={fetchEvents}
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

      {/* Structured Events Table with confirmed columns (Section 1.1) */}
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading-center">
              <div className="spinner" />
              <span>Loading events...</span>
            </div>
          ) : events.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📅</div>
              <h3>No events match your criteria</h3>
              <p>Try clearing filters or create your first event using the button above.</p>
              {(statusFilter || searchFilter || locationFilter || typeFilter || dateFrom || dateTo) && (
                <button className="btn btn-secondary btn-sm" onClick={clearFilters}>
                  Reset All Filters
                </button>
              )}
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th>Event Title</th>
                    <th>Status</th>
                    <th>Event Date</th>
                    <th>Timing</th>
                    <th>Venue & City</th>
                    <th>Type</th>
                    <th>Registrations</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map(ev => {
                    const isCancelled = ev.status === 'cancelled';

                    return (
                      <tr 
                        key={ev.id} 
                        className={`row-clickable ${isCancelled ? 'badge-row-cancelled' : ''}`}
                        onClick={() => navigate(`/organizer/events/${ev.id}`)}
                      >
                        <td style={{ fontWeight: 600 }}>
                          <div>{ev.title}</div>
                          {isCancelled && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 500 }}>
                              🚫 Cancelled Event
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`badge badge-${ev.status}`}>{ev.status}</span>
                        </td>
                        <td>{formatDate(ev.event_date)}</td>
                        <td>
                          {formatTime(ev.start_time)} - {formatTime(ev.end_time)}
                        </td>
                        <td>{ev.venue_name || ev.city || 'TBD'}</td>
                        <td>{ev.event_type || 'General'}</td>
                        <td>
                          {ev.active_registrations} / {ev.capacity}
                        </td>
                        <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                          <button 
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.75rem' }}
                            onClick={() => navigate(`/organizer/events/${ev.id}`)}
                          >
                            Details →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create Event Modal (Section 2) */}
      <EventFormModal 
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleCreateEvent}
        title="Create New Event"
      />
    </div>
  );
};
