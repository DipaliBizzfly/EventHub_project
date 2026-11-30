import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { EventFormModal } from '../../components/EventFormModal';
import { Icon } from '../../components/ui/Icon';
import { FilterToolbar } from '../../components/ui/FilterToolbar';
import { DateTimePicker } from '../../components/ui/DateTimePicker';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Pagination } from '../../components/ui/Pagination';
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
  const [sortBy, setSortBy] = useState('date-asc');
  const [page, setPage] = useState(1);

  const sortedEvents = useMemo(() => [...events].sort((left, right) => {
    if (sortBy === 'title-asc') return (left.title || '').localeCompare(right.title || '');
    const order = (left.event_date || '').localeCompare(right.event_date || '');
    return sortBy === 'date-desc' ? -order : order;
  }), [events, sortBy]);
  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(sortedEvents.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageEvents = sortedEvents.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => { setPage(1); }, [statusFilter, searchFilter, locationFilter, typeFilter, dateFrom, dateTo, sortBy]);

  const fetchEvents = async (showLoading = true) => {
    if (showLoading) setLoading(true);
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
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    setStatusFilter(initialStatus);
    setSearchFilter(initialSearch);
  }, [location.search]);

  useEffect(() => {
    fetchEvents();
    const refreshTimer = window.setInterval(() => fetchEvents(false), 30000);
    return () => window.clearInterval(refreshTimer);
  }, [token, statusFilter, searchFilter, locationFilter, typeFilter, dateFrom, dateTo]);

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
    navigate(`/organizer/events/${data.event.id}`, { state: { flashMessage: 'Event created successfully.', flashType: 'success' } });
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
            background: 'var(--primary-purple-light, #F8EDE0)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Icon name="calendar" size={24} color="#A94442" />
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
            boxShadow: '0 4px 14px rgba(169, 68, 66, 0.25)',
            whiteSpace: 'nowrap'
          }}
        >
          <span>➕</span> Create Event
        </button>
      </div>

      <FilterToolbar
        search={searchFilter}
        onSearch={setSearchFilter}
        searchPlaceholder="Search event title..."
        activeCount={[searchFilter, statusFilter, locationFilter, typeFilter, dateFrom || dateTo].filter(Boolean).length}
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
            <span>Status</span>
            <CustomSelect className="form-control-select" ariaLabel="Event status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} options={[
              { value: '', label: 'All statuses' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'running', label: 'Running' }, { value: 'ended', label: 'Ended' }, { value: 'cancelled', label: 'Cancelled' }
            ]} />
          </label>
          <label className="filter-field">
            <span>Location or city</span>
            <input className="form-control" value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)} placeholder="Any location" />
          </label>
          <label className="filter-field">
            <span>Event type</span>
            <input className="form-control" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} placeholder="Any type" />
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
            <span>{[statusFilter, locationFilter, typeFilter, dateFrom || dateTo].filter(Boolean).length} filters selected</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={fetchEvents}>Apply filters</button>
          </div>
        </div>
      </FilterToolbar>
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
                  {pageEvents.map(ev => {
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
        {!loading && sortedEvents.length > 0 && <Pagination page={currentPage} totalItems={sortedEvents.length} pageSize={pageSize} onPageChange={setPage} />}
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
