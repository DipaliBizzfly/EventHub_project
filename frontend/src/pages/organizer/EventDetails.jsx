import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EventFormModal } from '../../components/EventFormModal';
import { formatDate, formatTime, formatDateTime, calculateDuration, formatCurrency } from '../../utils/formatters';

export const EventDetails = () => {
  const { id } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Attendance & Participants summary for Ended/Past events (Requirement 7)
  const [attendanceData, setAttendanceData] = useState(null);
  const [loadingAttendance, setLoadingAttendance] = useState(false);

  // Modals
  const [editOpen, setEditOpen] = useState(false);
  const [confirmEditOpen, setConfirmEditOpen] = useState(false);
  const [pendingEditData, setPendingEditData] = useState(null);
  const [cancelEventOpen, setCancelEventOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchDetails = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/organizer/events/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEvent(data.event);
        // Also fetch attendance summary
        fetchAttendance();
      } else {
        setError('Failed to load event details.');
      }
    } catch (err) {
      setError('Network error loading event.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendance = async () => {
    setLoadingAttendance(true);
    try {
      const res = await fetch(`/api/organizer/events/${id}/participants`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAttendanceData(data);
      }
    } catch (err) {
      console.error('Error fetching attendance', err);
    } finally {
      setLoadingAttendance(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id, token]);

  // Edit Workflow with Confirmation Popup (Section 4 step 6)
  const handleEditSubmit = (formData) => {
    setPendingEditData(formData);
    setConfirmEditOpen(true);
  };

  const executeEdit = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/organizer/events/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(pendingEditData)
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to update event.');
      }
      setConfirmEditOpen(false);
      setPendingEditData(null);
      await fetchDetails();
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Cancel Workflow with Confirmation Popup (Section 5 step 3)
  const executeCancel = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/organizer/events/${id}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to cancel event.');
      }
      setCancelEventOpen(false);
      await fetchDetails();
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-center">
        <div className="spinner" />
        <span>Loading event details...</span>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">⚠️</div>
        <h3>{error || 'Event not found'}</h3>
        <button className="btn btn-secondary btn-sm mt-4" onClick={() => navigate('/organizer/events')}>
          ← Back to Events List
        </button>
      </div>
    );
  }

  const isEligibleForManagement = event.status === 'upcoming'; // Section 3 & 4

  return (
    <div>
      {/* Top Action Bar with Preserved History Back Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
        <button 
          className="btn btn-secondary btn-sm"
          onClick={() => navigate(-1)}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', borderRadius: '8px' }}
        >
          ← Back
        </button>

        <div style={{ display: 'flex', gap: '8px' }}>
          {/* Clearly highlighted "See Participants for This Event" action near top (Section 3 & Section 6) */}
          <button 
            className="btn btn-primary btn-sm"
            style={{ fontWeight: 600, boxShadow: 'var(--shadow-md)' }}
            onClick={() => navigate(`/organizer/events/${id}/participants`)}
          >
            👥 See Participants for This Event
          </button>

          {/* Show Edit and Cancel actions only for open/upcoming events (Section 3 & 4 & 5) */}
          {isEligibleForManagement && (
            <>
              <button className="btn btn-secondary btn-sm" onClick={() => setEditOpen(true)}>
                ✏️ Edit Event
              </button>
              <button className="btn btn-danger btn-sm" onClick={() => setCancelEventOpen(true)}>
                🚫 Cancel Event
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Details Card */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ fontSize: '1.25rem' }}>{event.title}</h2>
              <span className={`badge badge-${event.status}`}>{event.status}</span>
            </div>
            <p className="text-muted" style={{ marginTop: '4px', fontSize: '0.8125rem' }}>
              Created on {new Date(event.created_at).toLocaleDateString()}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--accent)' }}>
              {event.active_registrations} / {event.capacity}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Registered Seats</div>
          </div>
        </div>

        <div className="card-body">
          {event.description && (
            <div style={{ marginBottom: '20px' }}>
              <h4 style={{ color: 'var(--text-secondary)', marginBottom: '6px' }}>Event Description</h4>
              <p style={{ lineHeight: 1.6, color: 'var(--text-primary)' }}>{event.description}</p>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
            <div className="card" style={{ padding: '16px', background: 'var(--bg-tertiary)' }}>
              <h4 style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '8px' }}>SCHEDULE</h4>
              <p><strong>Date:</strong> {formatDate(event.event_date)}</p>
              <p><strong>Time:</strong> {formatTime(event.start_time)} - {formatTime(event.end_time)} ({calculateDuration(event.start_time, event.end_time)})</p>
              <p><strong>Registration Closes:</strong> {formatDateTime(event.registration_deadline)}</p>
            </div>

            <div className="card" style={{ padding: '16px', background: 'var(--bg-tertiary)' }}>
              <h4 style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '8px' }}>LOCATION & VENUE</h4>
              <p><strong>Venue:</strong> {event.venue_name || 'N/A'}</p>
              <p><strong>City:</strong> {event.city || 'N/A'}</p>
              <p><strong>Full Address:</strong> {event.full_address || 'N/A'}</p>
            </div>

            <div className="card" style={{ padding: '16px', background: 'var(--bg-tertiary)' }}>
              <h4 style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '8px' }}>SETTINGS & RULES</h4>
              <p><strong>Event Type:</strong> {event.event_type || 'General'}</p>
              <p><strong>24h Reminder:</strong> {event.reminder_enabled ? '✓ Enabled' : 'Disabled'}</p>
              <p><strong>24h Cancellation Cutoff:</strong> {event.cancellation_cutoff_enabled ? '✓ Enforced' : 'No Cutoff'}</p>
              <p>
                <strong>Money Collection:</strong> {event.money_collection_enabled ? `${formatCurrency(event.amount_per_person, event.currency)}/person (At venue)` : 'Free Entry'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Requirement 7: Dedicated Participants & Attendance section inside Event Details */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="card-title">
              {event.status === 'cancelled' ? 'Participant Registrations' : 'Participants & Attendance Details'}
            </div>
            <span className="text-muted" style={{ fontSize: '0.8125rem' }}>
              {event.status === 'cancelled' 
                ? 'Registered attendees before the event was cancelled.' 
                : 'Participant registration records and real-time attendance tracking for this event.'}
            </span>
          </div>
          {/* Hide Attendance Manager button for Cancelled events */}
          {event.status !== 'cancelled' && (
            <button 
              className="btn btn-secondary btn-sm"
              onClick={() => navigate(`/organizer/events/${id}/participants`)}
            >
              Open Attendance Manager →
            </button>
          )}
        </div>

        <div className="card-body">
          {attendanceData?.summary && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '16px',
              marginBottom: '24px'
            }}>
              {/* Always Keep Total Registered visible */}
              <div style={{ padding: '16px', borderRadius: '12px', background: '#f5f2fd', border: '1px solid #eedeff' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#7c41f5', textTransform: 'uppercase' }}>
                  Total Registered
                </div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '4px' }}>
                  {attendanceData.summary.total_registered}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Active registered attendees
                </div>
              </div>

              {/* Hide Attended and Did Not Attend KPIs for Cancelled events */}
              {event.status !== 'cancelled' && (
                <>
                  <div style={{ padding: '16px', borderRadius: '12px', background: '#ecfdf5', border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#059669', textTransform: 'uppercase' }}>
                      Attended
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
                      {attendanceData.summary.attended}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Verified presence recorded
                    </div>
                  </div>

                  <div style={{ padding: '16px', borderRadius: '12px', background: '#fef2f2', border: '1px solid #fecaca' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#dc2626', textTransform: 'uppercase' }}>
                      Did Not Attend
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#dc2626', marginTop: '4px' }}>
                      {attendanceData.summary.not_attended}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Absent / Pending record
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Participant List Preview */}
          <div style={{ marginTop: '16px' }}>
            <h4 style={{ fontSize: '0.92rem', fontWeight: 700, marginBottom: '12px' }}>Registered Participants List</h4>
            {loadingAttendance ? (
              <div className="loading-center" style={{ padding: '24px 0' }}>
                <div className="spinner spinner-sm" />
                <span>Loading participants...</span>
              </div>
            ) : attendanceData?.participants?.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                No participants registered for this event yet.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table-custom">
                  <thead>
                    <tr>
                      <th>Participant Name</th>
                      <th>Email</th>
                      <th>Mobile</th>
                      <th>Registered At</th>
                      {event.status !== 'cancelled' && <th>Attendance Status</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceData?.participants?.map(p => (
                      <tr key={p.registration_id}>
                        <td style={{ fontWeight: 600 }}>{p.snapshot_name}</td>
                        <td>{p.snapshot_email}</td>
                        <td>{p.snapshot_mobile || 'N/A'}</td>
                        <td>{new Date(p.registered_at).toLocaleString()}</td>
                        {event.status !== 'cancelled' && (
                          <td>
                            {p.attendance_status === 'attended' ? (
                              <span className="badge badge-running">✓ Attended</span>
                            ) : event.status === 'ended' ? (
                              <span className="badge badge-ended">Not Attended</span>
                            ) : (
                              <span className="badge badge-upcoming" style={{ background: '#f5f4fb', color: '#6e3aec' }}>
                                Pending
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Form Modal */}
      <EventFormModal 
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEditSubmit}
        initialData={event}
        title="Edit Event Details"
      />

      {/* Confirmation Popup for Edit (Section 4 step 6) */}
      <ConfirmDialog 
        isOpen={confirmEditOpen}
        title="Confirm Event Changes"
        message="Are you sure you want to apply these changes? All registered participants will receive an in-app notification regarding the updated event schedule."
        confirmText="Yes, Save Changes"
        cancelText="Go Back"
        onConfirm={executeEdit}
        onCancel={() => setConfirmEditOpen(false)}
        loading={actionLoading}
      />

      {/* Confirmation Popup for Cancellation (Section 5 step 3) */}
      <ConfirmDialog 
        isOpen={cancelEventOpen}
        title="Confirm Event Cancellation"
        message="Are you sure you want to cancel this event? This action will block all further registrations and notify every active participant with the cancellation reason."
        confirmText="Yes, Cancel Event"
        cancelText="Keep Event"
        isDestructive={true}
        onConfirm={executeCancel}
        onCancel={() => setCancelEventOpen(false)}
        loading={actionLoading}
      />
    </div>
  );
};
