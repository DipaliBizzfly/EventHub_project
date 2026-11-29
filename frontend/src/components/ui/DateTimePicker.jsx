import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { CustomSelect } from './CustomSelect';
import { getTimePickerPosition, to24HourTime } from '../../utils/timePickerUtils';

const toDate = (value) => {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const toDateString = (date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/** A themed calendar that keeps the existing YYYY-MM-DD and YYYY-MM-DDTHH:mm values. */
export const DateTimePicker = ({
  name,
  value = '',
  onChange,
  min,
  max,
  showTime = false,
  required = false,
  placeholder = 'Select date',
  invalid = false
}) => {
  const wrapperRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [alignEnd, setAlignEnd] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const selectedDate = toDate(value.split('T')[0]);
    return selectedDate || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  });

  const [dateValue, timeValue = '09:00'] = value.split('T');
  const selectedDate = toDate(dateValue);
  const minDate = toDate(min?.split('T')[0]);
  const maxDate = toDate(max?.split('T')[0]);
  const today = toDateString(new Date());
  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const firstYear = Math.min(currentYear - 1, minDate?.getFullYear() ?? currentYear - 1, visibleMonth.getFullYear());
    const lastYear = Math.max(currentYear + 10, maxDate?.getFullYear() ?? currentYear + 10, visibleMonth.getFullYear());
    return Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index);
  }, [minDate?.getFullYear(), maxDate?.getFullYear(), visibleMonth.getFullYear()]);

  useEffect(() => {
    const closeOnOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const keepInViewport = () => {
      const bounds = wrapperRef.current?.getBoundingClientRect();
      if (bounds) {
        setAlignEnd(bounds.left + Math.min(310, window.innerWidth - 36) > window.innerWidth - 12);
        setOpenUp(window.innerHeight - bounds.bottom < 360 && bounds.top > 360);
      }
    };
    keepInViewport();
    window.addEventListener('resize', keepInViewport);
    return () => window.removeEventListener('resize', keepInViewport);
  }, [isOpen]);

  const firstDay = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const offset = firstDay.getDay();
  const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const calendarCells = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1)
  ];
  while (calendarCells.length % 7) calendarCells.push(null);

  const emitChange = (nextDate, nextTime = timeValue) => {
    const nextValue = showTime ? `${nextDate}T${nextTime || '09:00'}` : nextDate;
    onChange({ target: { name, value: nextValue, type: 'text' } });
  };

  const chooseDay = (day) => {
    const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
    const nextDate = toDateString(date);
    if ((minDate && date < minDate) || (maxDate && date > maxDate)) return;
    emitChange(nextDate);
    setIsOpen(false);
  };

  const changeMonth = (amount) => setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  const changeYear = (year) => setVisibleMonth((current) => new Date(Number(year), current.getMonth(), 1));

  return (
    <div className="event-date-picker" ref={wrapperRef}>
      <div className="event-date-picker-controls">
        <button
          type="button"
          className={`form-control event-date-trigger${isOpen ? ' is-open' : ''}${invalid ? ' is-invalid' : ''}`}
          data-field-name={name}
          aria-label={`${placeholder}${selectedDate ? `, ${selectedDate.toLocaleDateString()}` : ''}`}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-required={required}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span>{selectedDate ? selectedDate.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : placeholder}</span>
          <Icon name="calendar" size={17} />
        </button>
        {showTime && (
          <TimePicker
            value={timeValue}
            name={name}
            required={required}
            invalid={invalid}
            onChange={(event) => emitChange(dateValue || toDateString(new Date()), event.target.value)}
          />
        )}
      </div>
      {isOpen && (
        <div className={`event-calendar-popover${alignEnd ? ' align-end' : ''}${openUp ? ' opens-up' : ''}`} role="dialog" aria-label="Choose a date">
          <div className="event-calendar-header">
            <button type="button" className="event-calendar-nav" aria-label="Previous month" onClick={() => changeMonth(-1)}>
              <Icon name="chevron-left" size={17} />
            </button>
            <div className="event-calendar-month-year">
              <CustomSelect
                className="event-calendar-select month-select"
                ariaLabel="Month"
                value={visibleMonth.getMonth()}
                onChange={(event) => setVisibleMonth((current) => new Date(current.getFullYear(), Number(event.target.value), 1))}
                options={Array.from({ length: 12 }, (_, month) => ({ value: month, label: new Date(2000, month, 1).toLocaleDateString(undefined, { month: 'long' }) }))}
              />
              <CustomSelect
                className="event-calendar-select year-select"
                ariaLabel="Year"
                value={visibleMonth.getFullYear()}
                onChange={(event) => changeYear(event.target.value)}
                options={years.map((year) => ({ value: year, label: year }))}
              />
            </div>
            <button type="button" className="event-calendar-nav" aria-label="Next month" onClick={() => changeMonth(1)}>
              <Icon name="chevron-right" size={17} />
            </button>
          </div>
          <div className="event-calendar-grid" role="grid">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((weekday) => (
              <span className="event-calendar-weekday" role="columnheader" key={weekday}>{weekday}</span>
            ))}
            {calendarCells.map((day, index) => {
              if (!day) return <span className="event-calendar-empty" role="gridcell" key={`empty-${index}`} />;
              const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
              const valueString = toDateString(date);
              const disabled = (minDate && date < minDate) || (maxDate && date > maxDate);
              return (
                <button
                  type="button"
                  role="gridcell"
                  key={valueString}
                  className={`event-calendar-day${valueString === today ? ' is-today' : ''}${valueString === dateValue ? ' is-selected' : ''}`}
                  aria-label={date.toLocaleDateString(undefined, { dateStyle: 'full' })}
                  aria-pressed={valueString === dateValue}
                  disabled={disabled}
                  onClick={() => chooseDay(day)}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const TimePicker = ({ value = '09:00', onChange, name = 'time', invalid = false, required = false }) => {
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const hoursRef = useRef(null);
  const minutesRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const [hourValue = '09', minuteValue = '00'] = (value || '09:00').split(':');
  const currentHour = Number(hourValue) || 0;
  const [draft, setDraft] = useState({
    hour: String(currentHour % 12 || 12).padStart(2, '0'),
    minute: minuteValue,
    period: currentHour >= 12 ? 'PM' : 'AM'
  });

  useEffect(() => {
    if (!open) return undefined;
    const updatePosition = () => {
      const bounds = triggerRef.current?.getBoundingClientRect();
      if (!bounds) return;
      setPosition(getTimePickerPosition(bounds, window.innerWidth, window.innerHeight));
    };
    const closeOutside = (event) => {
      if (!wrapperRef.current?.contains(event.target) && !popoverRef.current?.contains(event.target)) setOpen(false);
    };
    const closeEscape = (event) => { if (event.key === 'Escape') setOpen(false); };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    hoursRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' });
    minutesRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' });
  }, [open, draft.hour, draft.minute]);

  const openPicker = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const hour = Number(hourValue) || 0;
    setDraft({
      hour: String(hour % 12 || 12).padStart(2, '0'),
      minute: minuteValue,
      period: hour >= 12 ? 'PM' : 'AM'
    });
    setPosition(null);
    setOpen(true);
  };

  const commitTime = () => {
    onChange?.({ target: { name, value: to24HourTime(draft.hour, draft.minute, draft.period) } });
    setOpen(false);
  };

  const displayHour = String(Number(hourValue) % 12 || 12).padStart(2, '0');
  const period = currentHour >= 12 ? 'PM' : 'AM';

  return (
    <div className="event-time-picker" ref={wrapperRef}>
      <button
        ref={triggerRef}
        type="button"
        className={'form-control event-time-trigger' + (open ? ' is-open' : '') + (invalid ? ' is-invalid' : '')}
        aria-label={'Select time, ' + displayHour + ':' + minuteValue + ' ' + period}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-required={required}
        onClick={openPicker}
      >
        <span>{displayHour}:{minuteValue} {period}</span><Icon name="clock" size={17} />
      </button>
      {open && position && createPortal(
        <div
          ref={popoverRef}
          className="event-time-popover"
          role="dialog"
          aria-label="Choose a time"
          style={{ position: 'fixed', top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight, '--event-time-column-height': `${position.columnHeight}px`, zIndex: 1400 }}
        >
          <div className="event-time-column-group">
            <div className="event-time-column-wrap">
              <span className="event-time-column-label">Hour</span>
              <div className="event-time-column" role="listbox" aria-label="Hour" ref={hoursRef}>
                {Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0')).map((hour) => (
                  <button key={hour} type="button" role="option" aria-selected={hour === draft.hour} className={hour === draft.hour ? 'is-selected' : ''} onClick={() => setDraft((current) => ({ ...current, hour }))}>{hour}</button>
                ))}
              </div>
            </div>
            <div className="event-time-column-wrap">
              <span className="event-time-column-label">Minute</span>
              <div className="event-time-column" role="listbox" aria-label="Minute" ref={minutesRef}>
                {Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0')).map((minute) => (
                  <button key={minute} type="button" role="option" aria-selected={minute === draft.minute} className={minute === draft.minute ? 'is-selected' : ''} onClick={() => setDraft((current) => ({ ...current, minute }))}>{minute}</button>
                ))}
              </div>
            </div>
            <div className="event-time-period-wrap">
              <span className="event-time-column-label">Period</span>
              <div className="event-time-period" role="group" aria-label="AM or PM">
                {['AM', 'PM'].map((item) => <button key={item} type="button" aria-pressed={draft.period === item} className={draft.period === item ? 'is-selected' : ''} onClick={() => setDraft((current) => ({ ...current, period: item }))}>{item}</button>)}
              </div>
            </div>
          </div>
          <div className="event-time-popover-footer"><span>Choose a time</span><button type="button" className="btn btn-primary btn-sm" onClick={commitTime}>Done</button></div>
        </div>,
        document.body
      )}
    </div>
  );
};
