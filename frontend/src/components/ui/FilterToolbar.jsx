import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { CustomSelect } from './CustomSelect';

export const FilterToolbar = ({
  search,
  onSearch,
  searchPlaceholder = 'Search events, participants, or details...',
  activeCount = 0,
  onClear,
  sortValue = '',
  onSortChange,
  sortOptions = [],
  children
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    const closeOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <section className="filter-toolbar card" ref={rootRef} aria-label="Search and filter records">
      <div className="filter-toolbar-main">
        <label className="filter-toolbar-search">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
        </label>
        <div className="filter-toolbar-actions">
          <button
            type="button"
            className={`filter-toolbar-button${open ? ' is-open' : ''}`}
            aria-expanded={open}
            aria-haspopup="true"
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name="filter" size={16} />
            <span>Filter</span>
            {activeCount > 0 && <span className="filter-count">{activeCount}</span>}
            <Icon name={open ? 'chevron-up' : 'chevron-down'} size={15} />
          </button>
          {sortOptions.length > 0 && (
            <div className="filter-toolbar-sort">
              <span>Sort</span>
              <CustomSelect ariaLabel="Sort records" value={sortValue} onChange={(event) => onSortChange(event.target.value)} options={sortOptions} />
            </div>
          )}
          {activeCount > 0 && (
            <button type="button" className="filter-toolbar-clear" onClick={onClear}>
              Clear filters
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="filter-toolbar-popover" role="group" aria-label="Filter options">
          {children}
        </div>
      )}
    </section>
  );
};
