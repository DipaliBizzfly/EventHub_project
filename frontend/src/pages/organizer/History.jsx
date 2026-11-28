import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate } from '../../utils/formatters';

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

  return (
    <div>
      <div className="page-header">
        <h1>Organizer History & Archives</h1>
        <p>Complete historical log of past and cancelled event records.</p>
      </div>

      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div className="card-title">Archived Events Records</div>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
              Showing {filteredHistory.length} of {history.length} record(s)
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input 
              type="text" 
              className="form-control" 
              style={{ width: '180px', padding: '6px 10px', fontSize: '0.8125rem' }} 
              placeholder="Search title or city..." 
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
              <option value="cancelled">Cancelled</option>
              <option value="ended">Ended</option>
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
                  {filteredHistory.map(ev => {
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
                              Cancelled Event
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
      </div>
    </div>
  );
};
