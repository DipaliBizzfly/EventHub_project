import React, { useEffect, useRef } from 'react';

export const ConfirmDialog = ({ isOpen, title, message, confirmText = 'Confirm', cancelText = 'Cancel', isDestructive = false, onConfirm, onCancel, loading = false, overlayClassName = '', dialogClassName = '', headerIcon = null }) => {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocus = document.activeElement;
    const firstButton = dialogRef.current?.querySelector('button:not(:disabled)');
    firstButton?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) onCancel?.();
      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll('button:not(:disabled)');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;
  return (
    <div className={`modal-overlay${overlayClassName ? ` ${overlayClassName}` : ''}`}>
      <div className={`modal${dialogClassName ? ` ${dialogClassName}` : ''}`} ref={dialogRef} role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
        <div className="modal-header">
          <div className="confirm-dialog-heading">
            {headerIcon && <span className="confirm-dialog-icon">{headerIcon}</span>}
            <h3 id="confirm-dialog-title">{title}</h3>
            {(dialogClassName.includes('registration-confirm-dialog') || dialogClassName.includes('signout-confirm-dialog')) && <span className="confirm-dialog-divider" aria-hidden="true" />}
          </div>
          <button className="icon-btn" aria-label="Close confirmation" onClick={onCancel} disabled={loading}>✕</button>
        </div>
        <div className="modal-body">
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{message}</p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary btn-sm" onClick={onCancel} disabled={loading}>
            {cancelText}
          </button>
          <button 
            className={`btn ${isDestructive ? 'btn-danger' : 'btn-primary'} btn-sm`} 
            onClick={onConfirm} 
            disabled={loading}
          >
            {loading ? <div className="spinner spinner-sm" /> : <>{dialogClassName.includes('registration-confirm-dialog') && <span aria-hidden="true">✓</span>}{confirmText}</>}
          </button>
        </div>
      </div>
    </div>
  );
};
