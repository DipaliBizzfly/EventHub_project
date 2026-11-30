import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate, formatDateTime } from '../../utils/formatters';
import { FilterToolbar } from '../../components/ui/FilterToolbar';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Pagination } from '../../components/ui/Pagination';

export const ParticipantHistory = () => {
  const { token } = useAuth();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters for Participant History (Requirement 6)
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('date-desc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await fetch('/api/participant/history', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const json = await res.json();
          setHistory(json.history || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [token]);

  const filteredHistory = history.filter(item => {
    if (searchFilter) {
      const q = searchFilter.toLowerCase();
      const matchTitle = item.title?.toLowerCase().includes(q);
      const matchVenue = item.venue_name?.toLowerCase().includes(q);
      const matchCity = item.city?.toLowerCase().includes(q);
      if (!matchTitle && !matchVenue && !matchCity) return false;
    }
    if (statusFilter) {
      if (statusFilter === 'cancelled') {
        return item.registration_status === 'cancelled' || item.event_status === 'cancelled';
      }
      if (statusFilter === 'attended') {
        return item.attendance_status === 'attended';
      }
      if (statusFilter === 'active') {
        return item.registration_status === 'active' && item.event_status !== 'cancelled';
      }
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
        <h1>Registration History</h1>
        <p>Comprehensive historical ledger of all your completed, cancelled, and attended events.</p>
      </div>

      <FilterToolbar
        search={searchFilter}
        onSearch={setSearchFilter}
        searchPlaceholder="Search event, venue, or city..."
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
              { value: '', label: 'All statuses' }, { value: 'attended', label: 'Attended' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'active', label: 'Active' }
            ]} />
          </label>
        </div>
      </FilterToolbar>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Past Events &amp; Attendance History</div>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
              Showing {filteredHistory.length} of {history.length} records
            </span>
          </div>
        </div>        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading-center">
              <div className="spinner" />
              <span>Loading registration records...</span>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🕒</div>
              <h3>No history records found</h3>
              <p>Your registration history and attendance records will appear here as events conclude.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th>Event Name</th>
                    <th>Event Date</th>
                    <th>Location</th>
                    <th>Registered At</th>
                  </tr>
                </thead>
                <tbody>
                  {pageHistory.map(item => {
                    const isEventCancelled = item.event_status === 'cancelled';
                    const isRegCancelled = item.registration_status === 'cancelled';
                    const isCancelled = isEventCancelled || isRegCancelled;

                    return (
                      <tr key={item.registration_id} className={isCancelled ? 'badge-row-cancelled' : ''}>
                        <td style={{ fontWeight: 600 }}>
                          <div>{item.title}</div>
                          {isRegCancelled && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 500, display: 'inline-block', marginTop: '2px' }}>
                              Registration Cancelled by You
                            </span>
                          )}
                          {isEventCancelled && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 500, display: 'inline-block', marginTop: '2px' }}>
                              ⚠️ Event Cancelled by Organizer
                            </span>
                          )}
                        </td>
                        <td>{formatDate(item.event_date)}</td>
                        <td>{item.venue_name || item.city || 'N/A'}</td>
                        <td>
                          {formatDateTime(item.registered_at)}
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
