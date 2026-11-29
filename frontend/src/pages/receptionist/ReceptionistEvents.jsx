import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate, formatTime } from '../../utils/formatters';

export const ReceptionistEvents = () => {
  const { token } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchEvents = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch('/api/receptionist/events', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store'
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load events.');
        if (active) setEvents(data.events || []);
      } catch (err) {
        if (active) setError(err.message || 'Could not load events.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchEvents();
    return () => { active = false; };
  }, [token]);

  const openDetails = async (eventId) => {
    setDetailsLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/receptionist/events/${eventId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load event details.');
      setSelectedEvent(data.event);
    } catch (err) {
      setError(err.message || 'Could not load event details.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const visibleEvents = events.filter((event) => {
    const needle = search.trim().toLocaleLowerCase();
    return !needle || [event.title, event.description, event.venue_name, event.city, event.status]
      .some((value) => String(value || '').toLocaleLowerCase().includes(needle));
  });

  return (
    <section className="receptionist-events-page">
      <div className="receptionist-events-header">
        <div>
          <h1>Events</h1>
          <p>View event schedules and venue details.</p>
        </div>
        <input
          type="search"
          className="form-control receptionist-event-search"
          aria-label="Search events"
          placeholder="Search events..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {loading ? <div className="loading-center receptionist-event-state">Loading events...</div> : (
        <div className="receptionist-events-panel">
          <div className="receptionist-events-count">{visibleEvents.length} {visibleEvents.length === 1 ? 'event' : 'events'}</div>
          {visibleEvents.length === 0 ? (
            <div className="receptionist-event-state">{search ? 'No events match your search.' : 'No events are available.'}</div>
          ) : (
            <div className="receptionist-events-table-wrap">
              <table className="table-custom receptionist-events-table">
                <thead><tr><th>Event</th><th>Date</th><th>Time</th><th>Venue</th><th>Capacity</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {visibleEvents.map((event) => (
                    <tr key={event.id}>
                      <td><strong>{event.title}</strong><small>{event.event_type || 'General'}</small></td>
                      <td>{formatDate(event.event_date)}</td>
                      <td>{formatTime(event.start_time)} – {formatTime(event.end_time)}</td>
                      <td>{event.venue_name || event.location || '—'}{event.city ? `, ${event.city}` : ''}</td>
                      <td>{event.active_registrations} / {event.capacity}</td>
                      <td><span className={`receptionist-event-status status-${String(event.status || '').toLowerCase()}`}>{event.status}</span></td>
                      <td><button type="button" className="btn btn-secondary btn-sm" disabled={detailsLoading} onClick={() => openDetails(event.id)}>View details</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {selectedEvent && (
        <div className="modal-overlay receptionist-event-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedEvent(null); }}>
          <section className="modal receptionist-event-detail" role="dialog" aria-modal="true" aria-labelledby="receptionist-event-title">
            <header className="modal-header">
              <div><h2 id="receptionist-event-title">{selectedEvent.title}</h2><span className={`receptionist-event-status status-${String(selectedEvent.status || '').toLowerCase()}`}>{selectedEvent.status}</span></div>
              <button type="button" className="icon-btn" aria-label="Close event details" onClick={() => setSelectedEvent(null)}>×</button>
            </header>
            <div className="modal-body receptionist-event-detail-body">
              {selectedEvent.description && <p className="receptionist-event-description">{selectedEvent.description}</p>}
              <dl>
                <div><dt>Date</dt><dd>{formatDate(selectedEvent.event_date)}</dd></div>
                <div><dt>Time</dt><dd>{formatTime(selectedEvent.start_time)} – {formatTime(selectedEvent.end_time)}</dd></div>
                <div><dt>Venue</dt><dd>{selectedEvent.venue_name || '—'}</dd></div>
                <div><dt>Address</dt><dd>{selectedEvent.full_address || selectedEvent.location || '—'}{selectedEvent.city ? `, ${selectedEvent.city}` : ''}</dd></div>
                <div><dt>Capacity</dt><dd>{selectedEvent.active_registrations} registered / {selectedEvent.capacity}</dd></div>
                <div><dt>Registration deadline</dt><dd>{selectedEvent.registration_deadline ? new Date(selectedEvent.registration_deadline).toLocaleString() : '—'}</dd></div>
                <div><dt>Event type</dt><dd>{selectedEvent.event_type || 'General'}</dd></div>
              </dl>
            </div>
            <footer className="modal-footer"><button type="button" className="btn btn-secondary" onClick={() => setSelectedEvent(null)}>Close</button></footer>
          </section>
        </div>
      )}
    </section>
  );
};
