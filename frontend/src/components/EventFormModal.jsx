import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { DateTimePicker, TimePicker } from './ui/DateTimePicker';
import { CustomSelect } from './ui/CustomSelect';
import { Icon } from './ui/Icon';
import { toDatetimeLocalValue } from '../utils/formatters';

export const EventFormModal = ({ isOpen, onClose, onSubmit, initialData = null, title = 'Create Event' }) => {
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
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [isOpen]);

  // Use the organizer's local calendar date for both date restrictions.
  const today = new Date();
  const todayDateString = `${today.getFullYear()}-${`${today.getMonth() + 1}`.padStart(2, '0')}-${`${today.getDate()}`.padStart(2, '0')}`;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (fieldErrors[name]) setFieldErrors((previous) => ({ ...previous, [name]: '' }));
  };

  const handleInitialValidate = (e) => {
    e.preventDefault();
    setError('');
    const nextErrors = {};
    if (!formData.title.trim()) nextErrors.title = 'Event Title is required.';
    if (!formData.venue_name.trim()) nextErrors.venue_name = 'Venue Name is required.';
    if (!formData.city.trim()) nextErrors.city = 'City is required.';
    if (!formData.event_date) nextErrors.event_date = 'Event Date is required.';
    else if (formData.event_date < todayDateString) nextErrors.event_date = 'Past dates are not allowed. Please select today or a future date.';
    if (!formData.start_time) nextErrors.start_time = 'Start Time is required.';
    if (!formData.end_time) nextErrors.end_time = 'End Time is required.';
    if (!formData.registration_deadline) nextErrors.registration_deadline = 'Last Registration Date & Time is required.';
    else {
      const registrationDate = formData.registration_deadline.split('T')[0];
      if (registrationDate < todayDateString) {
        nextErrors.registration_deadline = 'Last registration date cannot be before today. Please select a valid date.';
      } else if (formData.event_date && registrationDate > formData.event_date) {
        nextErrors.registration_deadline = 'Last registration date cannot be later than the event date. Please select a valid date.';
      }
    }
    if (!formData.capacity || Number(formData.capacity) <= 0) nextErrors.capacity = 'Capacity must be greater than 0.';
    if (formData.enable_money_collection && (!formData.amount_per_person || Number(formData.amount_per_person) <= 0)) {
      nextErrors.amount_per_person = 'Amount per person is required when Money Collection is enabled.';
    }
    setFieldErrors(nextErrors);
    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      requestAnimationFrame(() => {
        const field = document.querySelector(`[data-field="${firstInvalid}"]`);
        field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        field?.querySelector('input,textarea,button')?.focus({ preventScroll: true });
      });
      return;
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

  if (!isOpen) return null;

  return createPortal(
    <>
      <div className="modal-overlay event-form-overlay">
      <div className="modal event-form-modal" role="dialog" aria-modal="true" aria-labelledby="event-form-title">
        <div className="modal-header event-form-header">
          <h3 id="event-form-title">{title}</h3>
          <button className="icon-btn" onClick={onClose} disabled={submitting}>✕</button>
        </div>

        <form id="event-form" className="event-form-body" noValidate onSubmit={handleInitialValidate}>
          {error && <div className="alert alert-error">{error}</div>}

          {/* Core Info */}
          <div className={`form-group${fieldErrors.title ? ' has-field-error' : ''}`} data-field="title">
            <label className="form-label">Event Title <span className="required">*</span></label>
            <input 
              type="text" 
              name="title" 
              className={`form-control${fieldErrors.title ? ' is-invalid' : ''}`}
              aria-invalid={Boolean(fieldErrors.title)}
              value={formData.title} 
              onChange={handleChange} 
              placeholder="e.g. Annual Developers Conference 2026"
              required 
            />
            {fieldErrors.title && <span className="form-field-error" role="alert">{fieldErrors.title}</span>}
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

          <div className="event-form-two-column" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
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
            <div className={`form-group${fieldErrors.capacity ? ' has-field-error' : ''}`} data-field="capacity">
              <label className="form-label">Capacity <span className="required">*</span></label>
              <input 
                type="number" 
                name="capacity" 
                className={`form-control${fieldErrors.capacity ? ' is-invalid' : ''}`}
                aria-invalid={Boolean(fieldErrors.capacity)}
                value={formData.capacity} 
                onChange={handleChange} 
                min={1} 
                required 
              />
              {fieldErrors.capacity && <span className="form-field-error" role="alert">{fieldErrors.capacity}</span>}
            </div>
          </div>

          {/* Dates & Deadlines */}
          <div className="event-date-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div className={`form-group${fieldErrors.event_date ? ' has-field-error' : ''}`} data-field="event_date">
              <label className="form-label">Event Date <span className="required">*</span></label>
              <DateTimePicker
                name="event_date"
                value={formData.event_date}
                min={todayDateString}
                onChange={handleChange}
                placeholder="Select event date"
                required
                invalid={Boolean(fieldErrors.event_date)}
              />
              {fieldErrors.event_date && <span className="form-field-error" role="alert">{fieldErrors.event_date}</span>}
            </div>
            <div className={`form-group${fieldErrors.start_time ? ' has-field-error' : ''}`} data-field="start_time">
              <label className="form-label">Start Time <span className="required">*</span></label>
              <TimePicker
                name="start_time"
                value={formData.start_time}
                onChange={handleChange}
                invalid={Boolean(fieldErrors.start_time)}
                required 
              />
              {fieldErrors.start_time && <span className="form-field-error" role="alert">{fieldErrors.start_time}</span>}
            </div>
            <div className={`form-group${fieldErrors.end_time ? ' has-field-error' : ''}`} data-field="end_time">
              <label className="form-label">End Time <span className="required">*</span></label>
              <TimePicker
                name="end_time"
                value={formData.end_time}
                onChange={handleChange}
                invalid={Boolean(fieldErrors.end_time)}
                required 
              />
              {fieldErrors.end_time && <span className="form-field-error" role="alert">{fieldErrors.end_time}</span>}
            </div>
          </div>

          <div className={`form-group${fieldErrors.registration_deadline ? ' has-field-error' : ''}`} data-field="registration_deadline">
            <label className="form-label">
              Last Registration Date & Time (Deadline) <span className="required">*</span>
            </label>
            <DateTimePicker
              name="registration_deadline"
              value={formData.registration_deadline}
              min={todayDateString}
              max={formData.event_date ? `${formData.event_date}T23:59` : undefined}
              onChange={handleChange}
              showTime
              required
              placeholder="Select deadline date"
              invalid={Boolean(fieldErrors.registration_deadline)}
            />
            <span className="form-hint">Registration closes automatically after this exact deadline. Must be on or before the Event Date.</span>
            {fieldErrors.registration_deadline && <span className="form-field-error" role="alert">{fieldErrors.registration_deadline}</span>}
          </div>

          <div className="event-reminder-card">
            <span className="event-reminder-icon"><Icon name="bell" size={19} /></span>
            <label className="event-reminder-label">
              <input type="checkbox" name="reminder_enabled" checked={formData.reminder_enabled} onChange={handleChange} />
              <span><strong>24-Hour Reminder</strong><small>Send an automatic reminder to registered participants 24 hours before the event.</small></span>
            </label>
          </div>

          {/* Location details */}
          <div className="event-form-two-column" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className={`form-group${fieldErrors.venue_name ? ' has-field-error' : ''}`} data-field="venue_name">
              <label className="form-label">Venue Name <span className="required">*</span></label>
              <input 
                type="text" 
                name="venue_name" 
                className={`form-control${fieldErrors.venue_name ? ' is-invalid' : ''}`}
                aria-invalid={Boolean(fieldErrors.venue_name)}
                value={formData.venue_name} 
                onChange={handleChange} 
                placeholder="e.g. Grand Convention Center" 
                required
              />
              {fieldErrors.venue_name && <span className="form-field-error" role="alert">{fieldErrors.venue_name}</span>}
            </div>
            <div className={`form-group${fieldErrors.city ? ' has-field-error' : ''}`} data-field="city">
              <label className="form-label">City <span className="required">*</span></label>
              <input 
                type="text" 
                name="city" 
                className={`form-control${fieldErrors.city ? ' is-invalid' : ''}`}
                aria-invalid={Boolean(fieldErrors.city)}
                value={formData.city} 
                onChange={handleChange} 
                placeholder="e.g. San Francisco" 
                required
              />
              {fieldErrors.city && <span className="form-field-error" role="alert">{fieldErrors.city}</span>}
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
          <div className="event-option-card">
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginBottom: '10px' }}>
              <input type="checkbox" name="cancellation_cutoff_enabled" checked={formData.cancellation_cutoff_enabled} onChange={handleChange} />
              <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                24-Hour Cancellation Cutoff (Block participant cancellation within 24h of start)
              </span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input type="checkbox" name="enable_money_collection" checked={formData.enable_money_collection} onChange={handleChange} />
              <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                Enable Money Collection (Collected at venue upon entry)
              </span>
            </label>

            {formData.enable_money_collection && (
              <div className="event-form-money-grid" style={{ marginLeft: '24px', marginTop: '12px', display: 'grid', gridTemplateColumns: '140px 1fr', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Currency <span className="required">*</span></label>
                  <CustomSelect
                    name="currency"
                    className="form-control-select"
                    value={formData.currency}
                    onChange={handleChange}
                    ariaLabel="Currency"
                    options={[{ value: 'USD', label: 'USD ($)' }, { value: 'INR', label: 'INR (₹)' }]}
                  />
                </div>
                <div className={`form-group${fieldErrors.amount_per_person ? ' has-field-error' : ''}`} data-field="amount_per_person" style={{ marginBottom: 0 }}>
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
                      className={`form-control${fieldErrors.amount_per_person ? ' is-invalid' : ''}`}
                      aria-invalid={Boolean(fieldErrors.amount_per_person)}
                      style={{ paddingLeft: '28px' }}
                      value={formData.amount_per_person} 
                      onChange={handleChange} 
                      placeholder={formData.currency === 'INR' ? 'e.g. 500' : 'e.g. 50.00'} 
                      required 
                    />
                  </div>
                  {fieldErrors.amount_per_person && <span className="form-field-error" role="alert">{fieldErrors.amount_per_person}</span>}
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <span className="form-hint">Fee is collected in-person at venue; no online payment processing.</span>
                </div>
              </div>
            )}
          </div>

        </form>

        <div className="modal-footer event-form-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="event-form" className="btn btn-primary btn-sm" disabled={submitting}>
            {submitting ? <div className="spinner spinner-sm" /> : (initialData ? 'Save Changes' : 'Create Event / Publish')}
          </button>
        </div>

      </div>
      </div>

      {/* Confirmation Dialog before creating event */}
        <ConfirmDialog
          isOpen={confirmModalOpen}
          overlayClassName="event-confirm-overlay"
          dialogClassName={`event-confirm-dialog${initialData ? ' event-update-confirm-dialog' : ' event-create-confirm-dialog'}`}
          title={initialData ? 'Update Event' : 'Create Event'}
          message={initialData ? 'Are you sure you want to update this event?' : 'Are you sure you want to create this event?'}
          confirmText={initialData ? 'Update Event' : 'Create Event'}
          cancelText="Cancel"
          onConfirm={executeEventSubmission}
          onCancel={() => setConfirmModalOpen(false)}
          loading={submitting}
          headerIcon={initialData
            ? <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="9" width="31" height="33" rx="5" /><path d="M6 19h31M15 5v8M28 5v8M25 34l12-12 6 6-12 12-8 2z" /></svg>
            : <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="10" width="34" height="32" rx="5" /><path d="M7 20h34M16 6v8M32 6v8" /></svg>}
        />
    </>,
    document.body
  );
};
