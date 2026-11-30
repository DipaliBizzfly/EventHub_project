import React from 'react';

export const Pagination = ({ page, totalItems, pageSize = 5, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const firstRecord = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastRecord = Math.min(currentPage * pageSize, totalItems);
  const pageNumbers = totalPages <= 7
    ? Array.from({ length: totalPages }, (_, index) => index + 1)
    : currentPage <= 4
      ? [1, 2, 3, 4, 5, '...', totalPages]
      : currentPage >= totalPages - 3
        ? [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
        : [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];

  return (
    <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
      <span className="text-muted" aria-live="polite">Showing {firstRecord}-{lastRecord} of {totalItems} records</span>
      <nav aria-label="Pagination" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage <= 1} aria-label="Previous page">Previous</button>
        {pageNumbers.map((number, index) => number === '...'
          ? <span key={`ellipsis-${index}`} aria-hidden="true" style={{ padding: '0 4px', color: 'var(--text-muted)' }}>...</span>
          : <button key={number} type="button" className={number === currentPage ? 'btn-primary-purple' : 'btn btn-secondary btn-sm'} onClick={() => onPageChange(number)} aria-label={`Page ${number}`} aria-current={number === currentPage ? 'page' : undefined} style={number === currentPage ? { minWidth: '34px', padding: '5px 10px', borderRadius: '8px' } : { minWidth: '34px' }}>{number}</button>)}
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage >= totalPages} aria-label="Next page">Next</button>
        <span className="text-muted" style={{ marginLeft: '4px' }}>Page {currentPage} of {totalPages}</span>
      </nav>
    </div>
  );
};
