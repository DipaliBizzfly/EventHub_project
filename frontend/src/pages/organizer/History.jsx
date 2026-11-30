import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate } from '../../utils/formatters';
import { FilterToolbar } from '../../components/ui/FilterToolbar';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Pagination } from '../../components/ui/Pagination';

export const OrganizerHistory = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const initialStatus = queryParams.get('event_status') || queryParams.get('status') || '';

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters (Requirement 5 & 6)
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [sortBy, setSortBy] = useState('date-desc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setStatusFilter(initialStatus);
  }, [location.search]);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await fetch('/api/organizer/history', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setHistory(data.events || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
    const refreshTimer = window.setInterval(fetchHistory, 30000);
    return () => window.clearInterval(refreshTimer);
  }, [token]);

  const filteredHistory = history.filter(ev => {
    if (searchFilter) {
      const q = searchFilter.toLowerCase();
      const matchTitle = ev.title?.toLowerCase().includes(q);
      const matchLoc = (ev.city || ev.location || '')?.toLowerCase().includes(q);
      if (!matchTitle && !matchLoc) return false;
    }
    if (statusFilter && ev.status !== statusFilter) {
      return false;
    }
    return true;
  });
  const sortedHistory = useMemo(() => [...filteredHistory].sort((left, right) => {
    if (sortBy === 'title-asc') return (left.title || '').localeCompare(right.title || '');
    const order = (left.event_date || '').localeCompare(right.event_date || '');
    return sortBy === 'date-asc' ? order : -order;
  }), [filteredHistory, sortBy]);
  const pageSize = 5;
  const currentPage = Math.min(page, Math.max(1, Math.ceil(sortedHistory.length / pageSize)));
  const pageHistory = sortedHistory.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => { setPage(1); }, [searchFilter, statusFilter, sortBy]);

  return (
    <div>
      <div className="page-header">
        <h1>Organizer History & Archives</h1>
        <p>Complete historical log of past and cancelled event records.</p>
      </div>

      <FilterToolbar
        search={searchFilter}
        onSearch={setSearchFilter}
        searchPlaceholder="Search event title, city, or venue..."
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
            <span>Event status</span>
            <CustomSelect className="form-control-select" ariaLabel="Event status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} options={[
              { value: '', label: 'All statuses' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'ended', label: 'Ended' }
            ]} />
          </label>
        </div>
      </FilterToolbar>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Archived Events Records</div>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
              Showing {filteredHistory.length} of {history.length} record(s)
            </span>
          </div>
        </div>        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading-center">
              <div className="spinner" />
              <span>Loading archive logs...</span>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🕒</div>
              <h3>No past event records found</h3>
              <p>Ended and cancelled events will automatically appear in this historical archive.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th>Event Title</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Location</th>
                    <th>Total Registered</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageHistory.map(ev => {
                    const isCancelled = ev.status === 'cancelled';

                    return (
                      <tr 
                        key={ev.id} 
                        className={`row-clickable ${isCancelled ? 'badge-row-cancelled' : ''}`}
                        onClick={() => navigate(`/organizer/events/${ev.id}`)}
                      >
                        <td style={{ fontWeight: 600 }}>
                          <div>{ev.title}</div>
                        </td>
                        <td>
                          {isCancelled ? (
                            <span className="badge badge-cancelled">
                              Cancelled
                            </span>
                          ) : (
                            <span className={`badge badge-${ev.status}`}>
                              {ev.status === 'ended' ? 'Ended' : ev.status}
                            </span>
                          )}
                        </td>
                        <td>{formatDate(ev.event_date)}</td>
                        <td>{ev.city || ev.location || 'N/A'}</td>
                        <td>{ev.active_registrations}</td>
                        <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                          <button 
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: '0.75rem' }}
                            onClick={() => navigate(`/organizer/events/${ev.id}`)}
                          >
                            View →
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
        {!loading && <Pagination page={currentPage} totalItems={sortedHistory.length} pageSize={pageSize} onPageChange={setPage} />}
      </div>
    </div>
  );
};
