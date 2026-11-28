import React from 'react';

export const KPICard = ({ title, count, subtitle, icon, color, bg, onClick }) => {
  return (
    <div 
      className="kpi-card" 
      onClick={onClick}
      style={{ '--kpi-color': color, '--kpi-bg': bg }}
    >
      <div className="kpi-icon">{icon}</div>
      <div className="kpi-value">{count ?? 0}</div>
      <div className="kpi-label">{title}</div>
      {subtitle && <div className="kpi-hint">{subtitle}</div>}
    </div>
  );
};
