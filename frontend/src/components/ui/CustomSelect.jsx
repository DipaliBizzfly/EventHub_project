import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';

export const CustomSelect = ({ value = '', onChange, options = [], className = '', ariaLabel, name }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = options.find((option) => String(option.value) === String(value));
  const normalizedOptions = useMemo(() => options.map((option) => ({ ...option, value: String(option.value) })), [options]);

  useEffect(() => {
    const close = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const escape = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  const selectOption = (option) => {
    onChange?.({ target: { name, value: option.value } });
    setOpen(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) { setOpen(true); return; }
      const currentIndex = normalizedOptions.findIndex((option) => option.value === String(value));
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const next = normalizedOptions[(currentIndex + direction + normalizedOptions.length) % normalizedOptions.length];
      if (next) selectOption(next);
    }
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setOpen((current) => !current); }
  };

  return (
    <div className={`custom-select ${className}`} ref={rootRef}>
      <button
        type="button"
        className="form-control custom-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={handleKeyDown}
      >
        <span>{selected?.label ?? ''}</span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={15} />
      </button>
      {open && (
        <div className="custom-select-menu" role="listbox" aria-label={ariaLabel}>
          {normalizedOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === String(value)}
              className={`custom-select-option${option.value === String(value) ? ' is-selected' : ''}`}
              onClick={() => selectOption(option)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
