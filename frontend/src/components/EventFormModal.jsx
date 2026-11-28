import React, { useState } from 'react';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { toDatetimeLocalValue } from '../utils/formatters';

export const EventFormModal = ({ isOpen, onClose, onSubmit, initialData = null, title = 'Create Event' }) => {
  if (!isOpen) return null;

  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    description: initialData?.description || '',
    event_type: initialData?.event_type || 'Conference',
    event_date: initialData?.event_date ? initialData.event_date.split('T')[0] : '',
    start_time: initialData?.start_time ? initialData.start_time.slice(0, 5) : '09:00',
    end_time: initialData?.end_time ? initialData.end_time.slice(0, 5) : '17:00',
    registration_deadline: toDatetimeLocalValue(initialData?.registration_deadline),
    location: initialData?.location || '',
    venue_name: initialData?.venue_name || '',
    full_address: initialData?.full_address || '',
    city: initialData?.city || '',
    capacity: initialData?.capacity || 50,
    currency: initialData?.currency || 'USD',
    reminder_enabled: initialData?.reminder_enabled || false,
    enable_money_collection: initialData?.money_collection_enabled || false,
    amount_per_person: initialData?.amount_per_person || '',
    cancellation_cutoff_enabled: initialData?.cancellation_cutoff_enabled !== undefined 
      ? initialData.cancellation_cutoff_enabled 
      : true
  });

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  // Dynamic today's date formatted as YYYY-MM-DD
  const todayDateString = new Date().toISOString().split('T')[0];

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleInitialValidate = (e) => {
    e.preventDefault();
    setError('');

    // Client validation
    if (!formData.title.trim()) return setError('Event Title is required.');
    if (!formData.venue_name.trim()) return setError('Venue Name is required.');
    if (!formData.city.trim()) return setError('City is required.');
    if (!formData.event_date) return setError('Event Date is required.');

    // Prevent past dates
    if (formData.event_date < todayDateString) {
      return setError('Past dates are not allowed. Please select today or a future date.');
    }

    if (!formData.start_time || !formData.end_time) return setError('Start Time and End Time are required.');
    if (!formData.registration_deadline) return setError('Last Registration Date & Time is required.');

    // Validate Last Registration Date Against Event Date
    const deadlineDatePart = formData.registration_deadline.split('T')[0];
    if (deadlineDatePart > formData.event_date) {
      return setError('Last registration date cannot be later than the event date. Please select a valid date.');
    }

    if (!formData.capacity || Number(formData.capacity) <= 0) return setError('Capacity must be greater than 0.');
    if (formData.enable_money_collection && (!formData.amount_per_person || Number(formData.amount_per_person) <= 0)) {
      return setError('Amount per person is required when Money Collection is enabled.');
    }

    // If all validation passes, show Confirmation Dialog
    setConfirmModalOpen(true);
  };

  const executeEventSubmission = async () => {
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(formData);
      setConfirmModalOpen(false);
      onClose();
    } catch (err) {
      setConfirmModalOpen(false);
      setError(err.message || 'Operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal" style={{ maxWidth: '680px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} disabled={submitting}>✕</button>
        </div>

        <form onSubmit={handleInitialValidate} style={{ overflowY: 'auto', padding: '20px 24px', flex: 1 }}>
          {error && <div className="alert alert-error">{error}</div>}

          {/* Core Info */}
          <div className="form-group">
            <label className="form-label">Event Title <span className="required">*</span></label>
            <input 
              type="text" 
              name="title" 
              className="form-control" 
              value={formData.title} 
              onChange={handleChange} 
              placeholder="e.g. Annual Developers Conference 2026"
              required 
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea 
              name="description" 
              className="form-control" 
              value={formData.description} 
              onChange={handleChange} 
              placeholder="Event details shown to Participants before registration..."
              rows={3} 
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Event Type</label>
              <input 
                type="text" 
                name="event_type" 
                className="form-control" 
                value={formData.event_type} 
                onChange={handleChange} 
                placeholder="e.g. Workshop, Seminar, Meetup" 
              />
            </div>
            <div className="form-group">
              <label className="form-label">Capacity <span className="required">*</span></label>
              <input 
                type="number" 
                name="capacity" 
                className="form-control" 
                value={formData.capacity} 
                onChange={handleChange} 
                min={1} 
                required 
              />
            </div>
          </div>

          {/* Dates & Deadlines */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Event Date <span className="required">*</span></label>
              <input 
                type="date" 
                name="event_date" 
                className="form-control" 
                min={new Date().toISOString().split('T')[0]}
                value={formData.event_date} 
                onChange={handleChange} 
                required 
              />
            </div>
            <div className="form-group">
              <label className="form-label">Start Time <span className="required">*</span></label>
              <input 
                type="time" 
                name="start_time" 
                className="form-control" 
                value={formData.start_time} 
                onChange={handleChange} 
                required 
              />
            </div>
            <div className="form-group">
              <label className="form-label">End Time <span className="required">*</span></label>
              <input 
                type="time" 
                name="end_time" 
                className="form-control" 
                value={formData.end_time} 
                onChange={handleChange} 
                required 
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">
              Last Registration Date & Time (Deadline) <span className="required">*</span>
            </label>
            <input 
              type="datetime-local" 
              name="registration_deadline" 
              className="form-control" 
              max={formData.event_date ? `${formData.event_date}T23:59` : undefined}
              value={formData.registration_deadline} 
              onChange={handleChange} 
              required 
            />
            <span className="form-hint">Registration closes automatically after this exact deadline. Must be on or before the Event Date.</span>
          </div>

          {/* Location details */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Venue Name <span className="required">*</span></label>
              <input 
                type="text" 
                name="venue_name" 
                className="form-control" 
                value={formData.venue_name} 
                onChange={handleChange} 
                placeholder="e.g. Grand Convention Center" 
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">City <span className="required">*</span></label>
              <input 
                type="text" 
                name="city" 
                className="form-control" 
                value={formData.city} 
                onChange={handleChange} 
                placeholder="e.g. San Francisco" 
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Complete Venue Address</label>
            <input 
              type="text" 
              name="full_address" 
              className="form-control" 
              value={formData.full_address} 
              onChange={handleChange} 
              placeholder="Full physical street address..." 
            />
          </div>

          {/* Checkboxes / Optional behaviors (Section 2.3, 2.4 & Page 5) */}
          <div style={{ background: 'var(--bg-tertiary)', padding: '16px', borderRadius: 'var(--radius)', marginTop: '8px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginBottom: '10px' }}>
              <input 
                type="checkbox" 
                name="reminder_enabled" 
                checked={formData.reminder_enabled} 
                onChange={handleChange} 
              />
              <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                24-Hour Reminder (Send automatic reminder to registered participants 24h prior)
              </span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginBottom: '10px' }}>
              <input 
                type="checkbox" 
                name="cancellation_cutoff_enabled" 
                checked={formData.cancellation_cutoff_enabled} 
                onChange={handleChange} 
              />
              <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                24-Hour Cancellation Cutoff (Block participant cancellation within 24h of start)
              </span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input 
                type="checkbox" 
                name="enable_money_collection" 
                checked={formData.enable_money_collection} 
                onChange={handleChange} 
              />
              <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                Enable Money Collection (Collected at venue upon entry)
              </span>
            </label>

            {formData.enable_money_collection && (
              <div style={{ marginLeft: '24px', marginTop: '12px', display: 'grid', gridTemplateColumns: '140px 1fr', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Currency <span className="required">*</span></label>
                  <select 
                    name="currency" 
                    className="form-control" 
                    value={formData.currency} 
                    onChange={handleChange}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="INR">INR (₹)</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">
                    Amount per Person ({formData.currency === 'INR' ? '₹' : '$'}) <span className="required">*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <span style={{ 
                      position: 'absolute', 
                      left: '12px', 
                      fontWeight: 600, 
                      color: 'var(--text-secondary)' 
                    }}>
                      {formData.currency === 'INR' ? '₹' : '$'}
                    </span>
                    <input 
                      type="number" 
                      step="0.01" 
                      name="amount_per_person" 
                      className="form-control" 
                      style={{ paddingLeft: '28px' }}
                      value={formData.amount_per_person} 
                      onChange={handleChange} 
                      placeholder={formData.currency === 'INR' ? 'e.g. 500' : 'e.g. 50.00'} 
                      required 
                    />
                  </div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <span className="form-hint">Fee is collected in-person at venue; no online payment processing.</span>
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer" style={{ padding: '16px 0 0 0', marginTop: '20px' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? <div className="spinner spinner-sm" /> : (initialData ? 'Save Changes' : 'Create Event / Publish')}
            </button>
          </div>
        </form>

        {/* Confirmation Dialog before creating event */}
        <ConfirmDialog
          isOpen={confirmModalOpen}
          title="Create Event"
          message="Are you sure you want to create this event?"
          confirmText="Create Event"
          cancelText="Cancel"
          onConfirm={executeEventSubmission}
          onCancel={() => setConfirmModalOpen(false)}
          loading={submitting}
        />
      </div>
    </div>
  );
};
