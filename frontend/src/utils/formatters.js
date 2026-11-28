/**
 * EventHub Date, Time, and Currency Formatting Utilities
 */

/**
 * Format a 24-hour time string ("14:30:00" or "14:30") into a clean 12-hour AM/PM string ("2:30 PM").
 */
export function formatTime(timeStr) {
  if (!timeStr) return '';
  const clean = timeStr.trim();
  const parts = clean.split(':');
  if (parts.length < 2) return clean;

  let hours = parseInt(parts[0], 10);
  const minutes = parts[1].padStart(2, '0');
  if (isNaN(hours)) return clean;

  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // hour '0' should be '12'

  return `${hours}:${minutes} ${ampm}`;
}

/**
 * Format a SQL DATE ("2026-12-15" or ISO string) without timezone shift.
 */
export function formatDate(dateStr, options = {}) {
  if (!dateStr) return '';

  if (typeof dateStr === 'string' && dateStr.includes('T')) {
    dateStr = dateStr.split('T')[0];
  }

  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const dateObj = new Date(year, month, day);
    return dateObj.toLocaleDateString(undefined, {
      year: 'numeric',
      month: options.month || 'short',
      day: 'numeric',
      ...options
    });
  }

  return new Date(dateStr).toLocaleDateString();
}

/**
 * Format a TIMESTAMPTZ (e.g. registration date/time or notification timestamp)
 * consistently as "28 November 2026, 11:45 AM"
 */
export function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return '';
  const dateObj = new Date(dateTimeStr);
  if (isNaN(dateObj.getTime())) return dateTimeStr;

  try {
    return dateObj.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  } catch (_) {
    const datePart = dateObj.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const timePart = dateObj.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
    return `${datePart}, ${timePart}`;
  }
}

/**
 * Calculate total event duration (e.g., "2 hrs 30 mins").
 */
export function calculateDuration(startTime, endTime) {
  if (!startTime || !endTime) return '';
  const [sH, sM] = startTime.split(':').map(Number);
  const [eH, eM] = endTime.split(':').map(Number);

  if (isNaN(sH) || isNaN(eH)) return '';

  let diffMins = (eH * 60 + (eM || 0)) - (sH * 60 + (sM || 0));
  if (diffMins < 0) diffMins += 24 * 60; // Crosses midnight

  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;

  if (hrs === 0) return `${mins} mins`;
  if (mins === 0) return `${hrs} hr${hrs > 1 ? 's' : ''}`;
  return `${hrs} hr${hrs > 1 ? 's' : ''} ${mins} mins`;
}

/**
 * Return formatted currency with appropriate symbol (USD '$' or INR '₹').
 */
export function formatCurrency(amount, currency = 'USD') {
  if (amount === undefined || amount === null || amount === '') return '';
  const num = parseFloat(amount);
  if (isNaN(num)) return '';

  const symbol = currency === 'INR' ? '₹' : '$';
  return `${symbol}${num.toFixed(2)}`;
}

/**
 * Return dynamic remaining registration time countdown string:
 * - "2 days left for registration"
 * - "1 day left for registration"
 * - "Registration closes today"
 * - null if deadline passed
 */
export function getRemainingRegistrationTime(deadlineStr) {
  if (!deadlineStr) return null;
  const deadline = new Date(deadlineStr);
  const now = new Date();

  const diffMs = deadline.getTime() - now.getTime();
  if (diffMs <= 0) return null;

  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffDays >= 2) {
    return `${diffDays} days left for registration`;
  } else if (diffDays === 1) {
    return `1 day left for registration`;
  } else {
    return `Registration closes today`;
  }
}

/**
 * Format registration deadline to HTML datetime-local format ("YYYY-MM-DDTHH:mm") in local time
 */
export function toDatetimeLocalValue(dateTimeStr) {
  if (!dateTimeStr) return '';
  const d = new Date(dateTimeStr);
  if (isNaN(d.getTime())) return '';

  const pad = (n) => String(n).padStart(2, '0');
  const YYYY = d.getFullYear();
  const MM = pad(d.getMonth() + 1);
  const DD = pad(d.getDate());
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());

  return `${YYYY}-${MM}-${DD}T${hh}:${mm}`;
}
