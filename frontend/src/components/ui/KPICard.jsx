import React from 'react';

export const KPICard = ({ title, count, subtitle, icon, color, bg, onClick, isActive = false }) => {
  const handleKeyDown = (event) => {
    if (!onClick || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    onClick();
  };

  return (
    <div 
      className={`kpi-card${isActive ? ' is-selected' : ''}${onClick ? ' is-interactive' : ''}`}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick ? isActive : undefined}
      style={{ '--kpi-color': color, '--kpi-bg': bg }}
    >
      <div className="kpi-icon">{icon}</div>
      <div className="kpi-value">{count ?? 0}</div>
      <div className="kpi-label">{title}</div>
      {subtitle && <div className="kpi-hint">{subtitle}</div>}
    </div>
  );
};
