export const to24HourTime = (hour12, minute, period) => {
  let hour = Number(hour12) % 12;
  if (period === 'PM') hour += 12;
  return String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
};

export const getTimePickerPosition = (bounds, viewportWidth, viewportHeight) => {
  const padding = 8;
  const width = Math.min(300, viewportWidth - padding * 2);
  const height = Math.max(0, Math.min(310, viewportHeight - bounds.bottom - padding * 2));
  const columnHeight = Math.max(40, Math.min(190, height - 82));
  const openUp = false;
  const top = Math.max(padding, Math.min(bounds.bottom + padding, viewportHeight - padding));
  const left = Math.max(padding, Math.min(bounds.left, viewportWidth - width - padding));
  return { top, left, width, maxHeight: height, columnHeight, openUp };
};
