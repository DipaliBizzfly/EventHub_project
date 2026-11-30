import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTime } from '../../utils/formatters';
import { FilterToolbar } from '../../components/ui/FilterToolbar';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Pagination } from '../../components/ui/Pagination';

export const EventParticipants = () => {
  const { id } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState({
    event_title: '',
    event_status: 'upcoming',
    summary: { total_registered: 0, cancelled_count: 0, attended: 0, not_attended: 0 },
    participants: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedParticipant, setSelectedParticipant] = useState(null);
  const [toggleLoading, setToggleLoading] = useState(null);

  const isEnded = data?.event_status === 'ended';
  const isCancelled = data?.event_status === 'cancelled';

  // Filters (Requirement 6)
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [page, setPage] = useState(1);
  const sortedParticipants = useMemo(() => [...data.participants].sort((left, right) => {
    const order = (left.snapshot_name || '').localeCompare(right.snapshot_name || '');
    return sortBy === 'name-desc' ? -order : order;
  }), [data.participants, sortBy]);
  const pageSize = 5;
  const currentPage = Math.min(page, Math.max(1, Math.ceil(sortedParticipants.length / pageSize)));
  const pageParticipants = sortedParticipants.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => { setPage(1); }, [searchFilter, statusFilter, attendanceFilter, sortBy]);

  const fetchParticipants = async () => {
    try {
      const params = new URLSearchParams();
      if (searchFilter) params.append('search', searchFilter);
      if (statusFilter) params.append('status', statusFilter);
      if (attendanceFilter) params.append('attendance', attendanceFilter);

      const res = await fetch(`/api/organizer/events/${id}/participants?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        setData({
          event_title: json.event_title || '',
          event_status: json.event_status || 'upcoming',
          summary: json.summary || { total_registered: 0, cancelled_count: 0, attended: 0, not_attended: 0 },
          participants: Array.isArray(json.participants) ? json.participants : []
        });
        setError('');
      } else {
        const errJson = await res.json().catch(() => ({}));
        setError(errJson.error || 'Failed to load participants for this event.');
      }
    } catch (err) {
      console.error(err);
      setError('Network error while loading participants.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParticipants();
  }, [id, token, searchFilter, statusFilter, attendanceFilter]);

  // Attendance Toggle (Section 6.1)
  const handleToggleAttendance = async (registrationId, currentStatus) => {
    const nextStatus = currentStatus === 'attended' ? 'not_attended' : 'attended';
    setToggleLoading(registrationId);
    try {
      const res = await fetch(`/api/organizer/events/${id}/attendance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          registration_id: registrationId,
          status: nextStatus
        })
      });
      if (res.ok) {
        await fetchParticipants();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setToggleLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="loading-center">
        <div className="spinner" />
        <span>Loading participant roster...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px' }}>
          <button 
            className="btn btn-secondary btn-sm"
            onClick={() => navigate(-1)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', borderRadius: '8px' }}
          >
            ← Back
          </button>
        </div>
        <div className="empty-state">
          <div className="empty-state-icon">⚠️</div>
          <h3>Unable to load participants</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
        <button 
          className="btn btn-secondary btn-sm"
          onClick={() => navigate(-1)}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', borderRadius: '8px' }}
        >
          ← Back
        </button>
      </div>

      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1>Participants: {data.event_title}</h1>
          <p>Review registered attendees, filter records, and track attendance (Section 6 & 6.1).</p>
        </div>
        <div>
          <span className={`badge badge-${data.event_status}`} style={{ fontSize: '0.875rem', padding: '6px 14px' }}>
            Event Status: {data.event_status}
          </span>
        </div>
      </div>

      {/* Attendance Summary Reconciliation Box - Hide completely for Cancelled Events */}
      {data.event_status !== 'cancelled' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
          <div className="card" style={{ padding: '20px', borderLeft: '4px solid var(--accent)' }}>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>ACTIVE REGISTERED</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {data.summary.total_registered}
            </div>
          </div>

          <div className="card" style={{ padding: '20px', borderLeft: '4px solid var(--danger)' }}>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>CANCELLED REGISTRATIONS</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--danger)' }}>
              {data.summary.cancelled_count || 0}
            </div>
          </div>

          <div className="card" style={{ padding: '20px', borderLeft: '4px solid var(--success)' }}>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>TOTAL ATTENDED</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--success)' }}>
              {data.summary.attended}
            </div>
          </div>

          <div className="card" style={{ padding: '20px', borderLeft: '4px solid var(--warning)' }}>
            <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>TOTAL NOT ATTENDED</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--warning)' }}>
              {data.summary.not_attended}
            </div>
          </div>
        </div>
      )}

      <FilterToolbar
        search={searchFilter}
        onSearch={setSearchFilter}
        searchPlaceholder="Search participant name, email, or mobile..."
        activeCount={[searchFilter, statusFilter, attendanceFilter].filter(Boolean).length}
        onClear={() => { setSearchFilter(''); setStatusFilter(''); setAttendanceFilter(''); }}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { value: 'name-asc', label: 'Name: A to Z' },
          { value: 'name-desc', label: 'Name: Z to A' }
        ]}
      >
        <div className="filter-popover-grid">
          <label className="filter-field">
            <span>Registration status</span>
            <CustomSelect className="form-control-select" ariaLabel="Registration status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} options={[
              { value: '', label: 'All statuses' }, { value: 'active', label: 'Active only' }, { value: 'cancelled', label: 'Cancelled only' }
            ]} />
          </label>
          <label className="filter-field">
            <span>Attendance</span>
            <CustomSelect className="form-control-select" ariaLabel="Attendance" value={attendanceFilter} onChange={(event) => setAttendanceFilter(event.target.value)} options={[
              { value: '', label: 'All attendance' }, { value: 'attended', label: 'Attended' }, { value: 'not_attended', label: 'Not attended' }
            ]} />
          </label>
        </div>
      </FilterToolbar>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Participant Roster</div>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
              Showing {data.participants.length} record(s) • Click any row for complete snapshot
            </span>
          </div>
        </div>        <div className="card-body" style={{ padding: 0 }}>
          {data.participants.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">👥</div>
              <h3>No participants match criteria</h3>
              <p>Try clearing filters or check back once registrations are submitted.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th>Participant Name</th>
                    <th>Email</th>
                    <th>Mobile</th>
                    <th>Registration Status</th>
                    <th>Registered At</th>
                    {!isCancelled && <th>Attendance</th>}
                    {!isEnded && !isCancelled && <th style={{ textAlign: 'right' }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {pageParticipants.map(p => {
                    const isCancelled = p.registration_status === 'cancelled';

                    return (
                      <tr 
                        key={p.registration_id} 
                        className={`row-clickable ${isCancelled ? 'badge-row-cancelled' : ''}`}
                        onClick={() => setSelectedParticipant(p)}
                      >
                        <td style={{ fontWeight: 600 }}>
                          <div>{p.snapshot_name}</div>
                          {isCancelled && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 500 }}>
                              Cancelled on {formatDateTime(p.cancelled_at)}
                            </span>
                          )}
                        </td>
                        <td>{p.snapshot_email}</td>
                        <td>{p.snapshot_mobile || 'N/A'}</td>
                        <td>
                          {isCancelled ? (
                            <span className="badge badge-cancelled" title="Participant cancelled registration">
                              Cancelled
                            </span>
                          ) : (
                            <span className="badge badge-active">
                              Active
                            </span>
                          )}
                        </td>
                        <td>{formatDateTime(p.registered_at)}</td>
                        {!isCancelled && (
                          <td>
                            {isRegCancelled ? (
                              <span className="badge badge-ended">N/A</span>
                            ) : p.attendance_status === 'attended' ? (
                              <span className="badge badge-success">Attended</span>
                            ) : isEnded ? (
                              <span className="badge badge-ended">Not Attended</span>
                            ) : (
                              <span className="badge badge-upcoming" style={{ background: '#FFF5EB', color: '#A94442' }}>
                                Pending
                              </span>
                            )}
                          </td>
                        )}
                        {!isEnded && !isCancelled && (
                          <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                            {!isCancelled && (
                              <button
                                className={`btn btn-sm ${p.attendance_status === 'attended' ? 'btn-secondary' : 'btn-primary'}`}
                                style={{ fontSize: '0.75rem', padding: '4px 10px' }}
                                disabled={toggleLoading === p.registration_id}
                                onClick={() => handleToggleAttendance(p.registration_id, p.attendance_status)}
                              >
                                {toggleLoading === p.registration_id ? (
                                  <div className="spinner spinner-sm" />
                                ) : (
                                  p.attendance_status === 'attended' ? 'Mark Not Attended' : 'Mark Attended'
                                )}
                              </button>
                            )}
                            {isCancelled && (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Seat Released
                              </span>
                            )}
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
        {!loading && <Pagination page={currentPage} totalItems={sortedParticipants.length} pageSize={pageSize} onPageChange={setPage} />}
      </div>

      {/* Participant Registration Snapshot Details Modal (Section 6 bullet 3) */}
      {selectedParticipant && (
        <div className="modal-overlay" onClick={() => setSelectedParticipant(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Participant Submitted Details</h3>
              <button className="icon-btn" onClick={() => setSelectedParticipant(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p className="text-muted" style={{ marginBottom: '16px', fontSize: '0.8125rem' }}>
                Complete snapshot submitted at registration time (immutable historical record).
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.875rem' }}>
                <div><strong>Full Name:</strong> {selectedParticipant.snapshot_name}</div>
                <div><strong>Email Address:</strong> {selectedParticipant.snapshot_email}</div>
                <div><strong>Mobile Number:</strong> {selectedParticipant.snapshot_mobile || 'None provided'}</div>
                <div><strong>Registration Status:</strong> {selectedParticipant.registration_status}</div>
                <div><strong>Registered At:</strong> {new Date(selectedParticipant.registered_at).toLocaleString()}</div>
                <div><strong>Attendance Status:</strong> {selectedParticipant.attendance_status}</div>
                {selectedParticipant.marked_at && (
                  <div><strong>Attendance Marked At:</strong> {new Date(selectedParticipant.marked_at).toLocaleString()}</div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedParticipant(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
