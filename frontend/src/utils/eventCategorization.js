const toLocalDate = (value) => {
  if (!value) return null;
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const isFutureOrCurrentEvent = (event, now) => {
  if (!event?.event_date || ['cancelled', 'ended'].includes(event.status)) return false;
  const eventDate = toLocalDate(event.event_date);
  if (!eventDate) return false;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (eventDate < today) return false;
  if (eventDate.getTime() === today.getTime() && event.end_time) {
    const [hour = 0, minute = 0, second = 0] = String(event.end_time).split(':').map(Number);
    const eventEnd = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate(), hour, minute, second);
    if (eventEnd <= now) return false;
  }
  return true;
};

/** Classify by the registration deadline's exact time, using calendar days. */
export const getUpcomingDeadlineCategory = (event, now = new Date()) => {
  if (!isFutureOrCurrentEvent(event, now)) return null;
  const deadline = event.registration_deadline ? new Date(event.registration_deadline) : null;
  if (!deadline || Number.isNaN(deadline.getTime())) return null;

  // A published future event remains discoverable after registration closes.
  // It moves to All Upcoming Events; only Open for Registration requires an
  // unexpired deadline and available seats.
  if (deadline <= now) return 'upcoming';

  // Open covers 15 calendar dates: today through the 14th following date.
  // The comparison above still uses the exact deadline time for expiration.
  const deadlineDay = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate());
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 15);
  if (deadlineDay < cutoff) {
    const availableSeats = Number(event.remaining_seats ?? (Number(event.capacity) - Number(event.active_registrations || 0)));
    return availableSeats > 0 ? 'open' : null;
  }
  return 'upcoming';
};
