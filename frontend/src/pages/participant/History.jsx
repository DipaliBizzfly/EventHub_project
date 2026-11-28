import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate, formatDateTime } from '../../utils/formatters';

export const ParticipantHistory = () => {
  const { token } = useAuth();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters for Participant History (Requirement 6)
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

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

  return (
    <div>
      <div className="page-header">
        <h1>Registration History</h1>
        <p>Comprehensive historical ledger of all your completed, cancelled, and attended events.</p>
      </div>

      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div className="card-title">Past Events & Attendance History</div>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
              Showing {filteredHistory.length} of {history.length} records
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input 
              type="text" 
              className="form-control" 
              style={{ width: '180px', padding: '6px 10px', fontSize: '0.8125rem' }} 
              placeholder="Search event or city..." 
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
              <option value="attended">Attended</option>
              <option value="cancelled">Cancelled</option>
              <option value="active">Active</option>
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
                  {filteredHistory.map(item => {
                    const isEventCancelled = item.event_status === 'cancelled';
                    const isRegCancelled = item.registration_status === 'cancelled';
                    const isCancelled = isEventCancelled || isRegCancelled;

                    return (
                      <tr key={item.registration_id} className={isCancelled ? 'badge-row-cancelled' : ''}>
                        <td style={{ fontWeight: 600 }}>
                          <div>{item.title}</div>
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
      </div>
    </div>
  );
};
