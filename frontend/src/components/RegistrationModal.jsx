import React, { useRef, useState } from 'react';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { CustomSelect } from './ui/CustomSelect';
import { formatCurrency } from '../utils/formatters';

export const RegistrationModal = ({ isOpen, onClose, event, onSubmit, user }) => {
  const [formData, setFormData] = useState({
    first_name: user?.full_name?.split(' ')[0] || '',
    last_name: user?.full_name?.split(' ').slice(1).join(' ') || '',
    email: user?.email || '',
    mobile_number: user?.mobile_number || '',
    gender: 'Prefer not to say',
    organization: '',
    designation_course: '',
    special_requirements: ''
  });

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submissionStarted = useRef(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!formData.first_name.trim() || !formData.last_name.trim()) {
      return setError('First Name and Last Name are required.');
    }
    if (!formData.email.trim()) return setError('Email Address is required.');
    if (!formData.mobile_number.trim()) return setError('Mobile Number is required.');

    // Step 2: Show confirmation popup (Section 3.2 step 2)
    setConfirmOpen(true);
  };

  const handleConfirmRegistration = async () => {
    if (submissionStarted.current) return;
    submissionStarted.current = true;
    setSubmitting(true);
    try {
      await onSubmit(formData);
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      setError(err.message || 'Registration failed.');
      setConfirmOpen(false);
    } finally {
      submissionStarted.current = false;
      setSubmitting(false);
    }
  };

  if (!isOpen || !event) return null;

  return (
    <>
      <div className="modal-overlay">
        <div className="modal" style={{ maxWidth: '600px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
          <div className="modal-header">
            <div>
              <h3>Event Registration</h3>
              <p className="text-muted" style={{ fontSize: '0.8125rem', marginTop: '2px' }}>{event.title}</p>
            </div>
            <button className="icon-btn" onClick={onClose} disabled={submitting}>✕</button>
          </div>

          <form onSubmit={handleFormSubmit} style={{ overflowY: 'auto', padding: '20px 24px', flex: 1 }}>
            {error && <div className="alert alert-error">{error}</div>}

            {/* Event Fee Notice (Section 2.4 & Section 3) */}
            {event.money_collection_enabled && (
              <div className="alert alert-warning" style={{ fontSize: '0.8125rem' }}>
                💵 <strong>Entry Fee: {formatCurrency(event.amount_per_person, event.currency)}/person.</strong> Notice: This amount will be collected at the event venue during entry.
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">First Name <span className="required">*</span></label>
                <input 
                  type="text" 
                  name="first_name" 
                  className="form-control" 
                  value={formData.first_name} 
                  onChange={handleChange} 
                  required 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Last Name <span className="required">*</span></label>
                <input 
                  type="text" 
                  name="last_name" 
                  className="form-control" 
                  value={formData.last_name} 
                  onChange={handleChange} 
                  required 
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Email Address <span className="required">*</span></label>
                <input 
                  type="email" 
                  name="email" 
                  className="form-control" 
                  value={formData.email} 
                  onChange={handleChange} 
                  required 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Mobile Number <span className="required">*</span></label>
                <input 
                  type="tel" 
                  name="mobile_number" 
                  className="form-control" 
                  value={formData.mobile_number} 
                  onChange={handleChange} 
                  placeholder="+1-555-0100" 
                  required 
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Gender</label>
              <CustomSelect name="gender" className="form-control-select" ariaLabel="Gender" value={formData.gender} onChange={handleChange} options={[
                { value: 'Prefer not to say', label: 'Prefer not to say' }, { value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }, { value: 'Non-binary', label: 'Non-binary' }, { value: 'Other', label: 'Other' }
              ]} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Organization / College / Company</label>
                <input 
                  type="text" 
                  name="organization" 
                  className="form-control" 
                  value={formData.organization} 
                  onChange={handleChange} 
                  placeholder="Optional" 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Designation / Course</label>
                <input 
                  type="text" 
                  name="designation_course" 
                  className="form-control" 
                  value={formData.designation_course} 
                  onChange={handleChange} 
                  placeholder="Optional" 
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Special Requirements / Dietary / Accessibility</label>
              <textarea 
                name="special_requirements" 
                className="form-control" 
                value={formData.special_requirements} 
                onChange={handleChange} 
                rows={2} 
                placeholder="Optional notes or accommodations..."
              />
            </div>

            <div className="modal-footer" style={{ padding: '16px 0 0 0', marginTop: '16px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                Review & Register
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Confirmation Dialog (Part 3 Section 3.2 step 2) */}
      <ConfirmDialog 
        isOpen={confirmOpen}
        title="Confirm Event Registration"
        message="Are you sure you want to register for this event?"
        confirmText="Register"
        cancelText="Cancel"
        onConfirm={handleConfirmRegistration}
        onCancel={() => setConfirmOpen(false)}
        loading={submitting}
        dialogClassName="registration-confirm-dialog"
        headerIcon={<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="12" width="48" height="44" rx="8"/><path d="M8 25h48M20 7v12M44 7v12M23 39l6 6 13-14"/></svg>}
      />
    </>
  );
};
