import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EventFormModal } from '../../components/EventFormModal';
import { Icon } from '../../components/ui/Icon';
import { ProfileAvatar } from '../../components/ui/ProfileAvatar';
import { formatDate, formatTime, formatDateTime, calculateDuration, formatCurrency } from '../../utils/formatters';

export const EventDetails = () => {
  const { id } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attendanceData, setAttendanceData] = useState(null);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelEventOpen, setCancelEventOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(() => ({
    type: location.state?.flashType || '',
    message: location.state?.flashMessage || ''
  }));

  const fetchAttendance = async () => {
    setLoadingAttendance(true);
    try {
      const res = await fetch(`/api/organizer/events/${id}/participants`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setAttendanceData(await res.json());
    } catch (err) {
      console.error('Error fetching attendance', err);
    } finally {
      setLoadingAttendance(false);
    }
  };

  const fetchDetails = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/organizer/events/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setEvent(data.event);
        fetchAttendance();
      } else setError('Failed to load event details.');
    } catch (err) {
      setError('Network error loading event.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDetails(); }, [id, token]);

  const handleEditSubmit = async (formData) => {
    setActionLoading(true);
    setActionFeedback({ type: '', message: '' });
    try {
      const res = await fetch(`/api/organizer/events/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(formData)
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to update event.');
      }
      setEditOpen(false);
      await fetchDetails();
      setActionFeedback({ type: 'success', message: 'Event changes saved successfully.' });
    } catch (err) {
      setActionFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  const executeCancel = async () => {
    setActionLoading(true);
    setActionFeedback({ type: '', message: '' });
    try {
      const res = await fetch(`/api/organizer/events/${id}/cancel`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to cancel event.');
      }
      setCancelEventOpen(false);
      await fetchDetails();
      setActionFeedback({ type: 'success', message: `“${event.title}” has been cancelled.` });
    } catch (err) {
      setActionFeedback({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <div className="loading-center"><div className="spinner" /><span>Loading event details...</span></div>;
  if (error || !event) return (
    <div className="empty-state">
      <div className="empty-state-icon">⚠️</div>
      <h3>{error || 'Event not found'}</h3>
      <button className="btn btn-secondary btn-sm mt-4" onClick={() => navigate('/organizer/events')}>← Back to Events List</button>
    </div>
  );

  const isEligibleForManagement = event.status === 'upcoming';
  const summary = attendanceData?.summary || { total_registered: 0, attended: 0, not_attended: 0 };
  const participants = attendanceData?.participants || [];

  return (
    <div className="event-details-page">
      {actionFeedback.message && <div className={`alert alert-${actionFeedback.type}`} role="status">{actionFeedback.message}</div>}
      <div className="event-details-actions">
        <button className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}><Icon name="chevron-left" size={16} /> Back</button>
        <div className="event-details-action-group">
          <button className="btn btn-primary btn-sm" onClick={() => navigate(`/organizer/events/${id}/participants`)}><Icon name="users" size={16} /> See Participants for This Event</button>
          {isEligibleForManagement && <>
            <button className="btn btn-secondary btn-sm" onClick={() => setEditOpen(true)}><Icon name="edit" size={15} /> Edit Event</button>
            <button className="btn btn-danger btn-sm" onClick={() => setCancelEventOpen(true)}>Cancel Event</button>
          </>}
        </div>
      </div>

      <section className="event-details-hero">
        <div className="event-hero-main">
          <div className="event-hero-icon"><Icon name="calendar" size={32} /></div>
          <div className="event-hero-copy">
            <div className="event-hero-badges"><span className="event-type-badge">{event.event_type || 'General'}</span><span className={`badge badge-${event.status}`}>{event.status}</span></div>
            <h1>{event.title}</h1>
            <p>Created on {new Date(event.created_at).toLocaleDateString()}</p>
          </div>
        </div>
        <div className="event-hero-seats"><strong>{event.active_registrations || 0}<span> / {event.capacity}</span></strong><small>Registered Seats</small></div>
        <div className="event-hero-ornament" aria-hidden="true"><span /><span /><span /></div>
      </section>

      <section className="event-description-panel">
        <div className="event-section-icon"><Icon name="edit" size={18} /></div>
        <div><h2>Event Description</h2><p>{event.description || 'No event description has been added.'}</p></div>
      </section>

      <section className="event-information-grid" aria-label="Event information">
        <article className="event-information-card schedule-card">
          <div className="event-card-heading"><span className="event-card-icon"><Icon name="calendar" size={19} /></span><h2>Schedule</h2></div>
          <dl><div><dt>Event date</dt><dd>{formatDate(event.event_date)}</dd></div><div><dt>Start time</dt><dd>{formatTime(event.start_time)}</dd></div><div><dt>End time</dt><dd>{formatTime(event.end_time)}</dd></div><div><dt>Duration</dt><dd>{calculateDuration(event.start_time, event.end_time)}</dd></div><div><dt>Registration closes</dt><dd>{formatDateTime(event.registration_deadline)}</dd></div></dl>
        </article>
        <article className="event-information-card venue-card">
          <div className="event-card-heading"><span className="event-card-icon"><Icon name="map-pin" size={19} /></span><h2>Location &amp; Venue</h2></div>
          <dl><div><dt>Venue</dt><dd>{event.venue_name || 'Not specified'}</dd></div><div><dt>City</dt><dd>{event.city || 'Not specified'}</dd></div><div><dt>Full address</dt><dd>{event.full_address || event.location || 'Not specified'}</dd></div></dl>
        </article>
        <article className="event-information-card rules-card">
          <div className="event-card-heading"><span className="event-card-icon"><Icon name="settings" size={19} /></span><h2>Settings &amp; Rules</h2></div>
          <dl><div><dt>Event type</dt><dd>{event.event_type || 'General'}</dd></div><div><dt>24-hour reminder</dt><dd>{event.reminder_enabled ? 'Enabled' : 'Disabled'}</dd></div><div><dt>Cancellation cutoff</dt><dd>{event.cancellation_cutoff_enabled ? 'Enforced' : 'No cutoff'}</dd></div><div><dt>Money collection</dt><dd>{event.money_collection_enabled ? `${formatCurrency(event.amount_per_person, event.currency)} per person` : 'Free entry'}</dd></div></dl>
        </article>
      </section>

      <section className="event-participants-panel">
        <header className="event-participants-header">
          <div><h2>Participants &amp; Attendance Details</h2><p>Participant registration records and real-time attendance tracking for this event.</p></div>
          {event.status !== 'cancelled' && <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/organizer/events/${id}/participants`)}>Open Attendance Manager <Icon name="arrow-right" size={15} /></button>}
        </header>
        <div className="event-attendance-kpis">
          <article className="event-attendance-kpi total-kpi"><span><Icon name="users" size={20} /></span><div><small>Total Registered</small><strong>{summary.total_registered}</strong><p>Active registered attendees</p></div></article>
          <article className="event-attendance-kpi attended-kpi"><span><Icon name="check-circle" size={20} /></span><div><small>Attended</small><strong>{summary.attended}</strong><p>Verified presence recorded</p></div></article>
          <article className="event-attendance-kpi absent-kpi"><span><Icon name="clock" size={20} /></span><div><small>Did Not Attend</small><strong>{summary.not_attended}</strong><p>Absent / pending record</p></div></article>
        </div>
        <div className="event-registered-list">
          <div className="event-list-title"><h3>Registered Participants</h3><span>{participants.length} records</span></div>
          {loadingAttendance ? <div className="loading-center event-participant-loading"><div className="spinner spinner-sm" /><span>Loading participants...</span></div> : participants.length ? (
            <div className="event-participant-grid">{participants.map((participant) => (
              <article className="event-participant-card" key={participant.registration_id}>
                <div className="event-participant-top"><ProfileAvatar user={{ id: participant.participant_id, full_name: participant.snapshot_name || 'Participant' }} size={44} /><div className="event-participant-identity"><strong>{participant.snapshot_name || 'Participant'}</strong><span>{participant.snapshot_email}</span></div></div>
                <div className="event-participant-meta"><span>Registered {new Date(participant.registered_at).toLocaleDateString()}</span><span className={`event-registration-status ${participant.registration_status === 'active' ? 'is-active' : 'is-cancelled'}`}>{participant.registration_status}</span></div>
                {event.status !== 'cancelled' && <div className="event-participant-attendance"><span>Attendance</span><strong className={`attendance-${participant.attendance_status}`}>{participant.attendance_status === 'attended' ? 'Attended' : event.status === 'ended' ? 'Not attended' : 'Pending'}</strong></div>}
              </article>
            ))}</div>
          ) : <div className="event-participant-empty"><span><Icon name="users" size={24} /></span><h3>No participants registered</h3><p>Participant registration records will appear here when someone registers for this event.</p></div>}
        </div>
      </section>

      <EventFormModal isOpen={editOpen} onClose={() => setEditOpen(false)} onSubmit={handleEditSubmit} initialData={event} title="Edit Event Details" />
      <ConfirmDialog
        isOpen={cancelEventOpen}
        overlayClassName="event-cancel-confirm-overlay"
        dialogClassName="event-cancel-confirm-dialog"
        title="Confirm Event Cancellation"
        message={`Are you sure you want to cancel “${event.title}”? This action will block further registrations and notify active participants.`}
        confirmText="Yes, Cancel Event"
        cancelText="Keep Event"
        isDestructive
        onConfirm={executeCancel}
        onCancel={() => setCancelEventOpen(false)}
        loading={actionLoading}
        headerIcon={<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="8" width="36" height="34" rx="5" /><path d="M6 18h36M15 4v8M33 4v8M18 28l12 10M30 28 18 38" /></svg>}
      />
    </div>
  );
};
